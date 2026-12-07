// FILE: src/jsGames/BattleMatch/BMShopPopups.js
/**
 * BMShopPopups — phần dùng chung của tab SHOP Battle Match (bản sao Battle Match 3): mua hàng, thoại thiếu gem, popup thưởng,
 * ô hiện vật (UniversalItem / UniversalShowcase / sao) và BuyMonsterPopup (mua rương bằng gem), dựng từ prefab gốc
 * (BMLayoutData) theo mã gốc decompiled/_global. Nạp sau BMPopups, trước BMShopTab (BMEconomy / BMRules / BMRewardPopup
 * chỉ đọc lúc gọi, có kiểm typeof).
 *   VIỆC 19 (anh 09/11/2026, "bỏ mua item bằng IAP trên shop, chuyển qua dùng ads"; cơ chế + cách trình bày chép từ Monster
 *   Hunter đợt 13, AdShop / adWidget): KHÔNG còn purchase(sku) / toast "Purchase successful!" / sự kiện 4001 trong Shop.
 *   Mọi món trước bán tiền thật nay đổi bằng video thưởng, hạn mức ở BMAdShop (BMRules.ADSHOP):
 *   adState(key)            'ready' | 'cd' (đang hồi) | 'out' (hết lượt) | 'noad' (sẵn sàng nhưng SDK chưa có video)
 *   adWidget(parent, scope, o)  nút video + chip "n/N TODAY" 4 trạng thái (viên thuốc ib_green có icon video / ib_yellow +
 *                           đồng hồ mm:ss / ib_max "TOMORROW" + tem ĐẶC "DAILY LIMIT" / ad_slate "NO VIDEO"), xem hàm.
 *   watchFor(host, key, o)  luồng xem video đổi hàng: lớp phủ chờ, use / cancel BMAdShop, thoại SUCCESS rồi o.grant(nth).
 *   adCard(host, card, scope, k, o)  thẻ item video k (0..2 +1 Meteor / Freezer / Revive, 3 LUCKY BOX) trên thẻ itemShopItem.
 *   adDock(host, parent, scope, o)   khay "Watch a video for" + nút "+N <icon>" + chip (FREE GEMS của Shop, AddHeartPopup).
 *   watchGem(host, o) / watchHeart(host, o)  FREE GEMS (+20, lượt 4 / 8 +50; chung bộ đếm với đảo gem tab Home) / +5 tim.
 *   outOfGem(host, layer)   OpenOutOfGemPopupCmd.Execute 0x2EA07C: thoại MỘT nút "NOT ENOUGH GEM! VISIT SHOP TO GET SOME
 *                           MORE?" / "OK", mood 1, tầng layer (titleText "Out of gem!" — prefab không có ô tiêu đề). OK
 *                           (m__0 0x2EA26C): ChangeTabView 1001, còn cho đổi thì SetFocus(3) + vùng cuộn Shop tới mục gem
 *                           (nay là thẻ FREE GEMS) = host.openShop(). Lệnh không phát tiếng.
 *   reward(host, o)         SignalManager.OpenUniversalRewardPopup: BMRewardPopup.open(host, o), o = {rewards, source, title,
 *                           bonus, layer, onClose}; chưa có BMRewardPopup thì áp thưởng thẳng như UniversalRewardPopup
 *                           .UpdateDatabase lúc mở popup (BMEconomy.applyRewards) rồi cập nhật thanh trên.
 *   item(node, type, id)    UniversalItem.Init 0x289610: tắt itemSprite / tokenItem / lồng; MONSTER (0) -> tokenItem trắng
 *                           "PokemonCollection/p{id}" + StarListManager.Init(sao đang có, sao tối đa, false); loại khác ->
 *                           itemSprite trắng itemToSpriteName[id] (BMPopups.item).
 *   stars(node, cur, max)   StarListManager.Init(cur, max, false) 0x41E558 = Init(max) 0x41E0FC (đủ max bản sao StarManager
 *                           mẫu, MỌI sao x = (i - (max - 1) / 2) x disBtwStar 0,25 m, y của mẫu; sao >= max tắt) rồi sao cur..
 *                           max - 1 SetStar(false). StarManager.SetStar 0x41E47C: Sprite0 tô TRẮNG (bỏ vàng prefab),
 *                           icon_star / icon_starempty.
 *   Showcase(node)          UniversalShowcase: init(type, qty, tên, ids) = Init 0x28F750 ("{q}\n<size=35%>{tên}", món
 *                           ids[Random.Range(0, số món)], countdown 2,5 s); update(dt) = Update 0x28FA34 (countdown -= dt,
 *                           < 0 thì món ngẫu nhiên mới qua UniversalItem.ChangeItemEffect 0x289D30 rồi nạp lại 2,5 s).
 *                           ChangeItemEffect: sprite đang bật (itemSprite / tokenItem) DOFade 0,5 trong 0,2 s; 0,23 s sau
 *                           (m__0 0x289F4C) Init món mới (màu trắng), UniversalItem scale 1,1 rồi DOScale 1 trong 0,3 s.
 *   monsterList(types)      DatabaseCenter.GetMonsterListByStarType 0x31BFEC: mỗi basetype lấy monsterByStarType (mọi quái
 *                           bật, BMEconomy.starTypeAll) duyệt TỪ CUỐI, nối lần lượt.
 *   buyMonster(host, slot, layer)  BuyMonsterPopupManager (prefab buymonsterpopup) — xem hàm.
 * Hằng gốc (<PrivateImplementationDetails>, đọc ở global-metadata.dat): DECO 0x371073 = ItemTextEnum 22..29 (đồ trang trí
 * park), STONES 0x371093 = đá 1-4 + 9-16 (y nguyên gốc: KHÔNG có đá 5-8).
 * rng = nguồn ngẫu nhiên [0, 1) của Shop (món trưng bày, rương, gói ưu đãi); test thay bằng hàm cố định.
 * Lỗi gốc đã sửa ở file này: không có (lỗi của tab ghi ở BMShopTab).
 */
var BMShopPopups = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV;
    var MONSTER = 0, ITEM = 1, GEM = 4;                 // UniversalItemType (ENUMS)
    var WHITE = '#ffffffff';
    var FLAG_REMOVE_ADS = 19;                            // GameEventFlag.RemoveAds
    var DECO = [22, 23, 24, 25, 26, 27, 28, 29];
    var STONES = [1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15, 16];
    var STAR_GAP = 25;                                   // StarListManager (2) của UniversalItem: disBtwStar 0,25 m (gốc)
    var STAR_W = 46.5, STAR_PAD = 5, STAR_ROW = 140;    // reskin: bề ngang sao, khe, dải sao tối đa (toạ độ StarListManager)
    // fb0911 việc 18 (anh 09/11 "trong reward, item nào có sao thì các sao xếp sát nhau hơn"): hình sao có lề trong suốt — phần
    // THẤY rộng STAR_VIS (đo render 1080: sao thấy 41 px / bước 52 px màn ở bước 46,67 cục bộ -> 40,6), khe thấy STAR_GAP_VIS
    // (khe màn ~2 px). Cỡ sao giữ như cũ (hệ số sk theo STAR_W + STAR_PAD / STAR_ROW), chỉ bước sao ngắn lại.
    var STAR_VIS = 40.6, STAR_GAP_VIS = 2;
    var STAR_ON = 'OfficialSpriteCollection2/icon_star', STAR_OFF = 'OfficialSpriteCollection2/icon_starempty';
    var SHOWCASE_DELAY = 2.5;                            // UniversalShowcase .ctor 0x28F73C: changeItemDelay
    // GameTools.GetPriceTextColor: thiếu gem -> LevelDesignData.outOfGemTextColor
    var OUT_OF_GEM = '#ffa093ff';
    // BuyMonsterPopupManager.SetPriceText 0x2C66B0: Color(137, 18, 161) tím trên nút xanh lá -> reskin (anh 06/11 "chữ tối
    // trên nút màu khó nhìn"): TRẮNG, viền xanh lá đậm đặt ở bm_layout RESKIN_TXT
    var PRICE_OK = '#ffffffff';
    // BuyMonsterPopupManager.Init 0x2C5FC8: shopSlot 0 / 1 / 2 (= chỉ số MatchChestData) -> tên, sprite rương, RewardSource
    var CHEST = [
        { name: 'BRONZE CHEST', sp: 'chest_11', sp2: 'chest_12', src: 2 },
        { name: 'SILVER CHEST', sp: 'chest_21', sp2: 'chest_22', src: 3 },
        { name: 'GOLDEN CHEST', sp: 'chest_31', sp2: 'chest_32', src: 4 }
    ];
    // items[0..3] của BuyMonsterPopup theo thứ tự cây prefab
    var SHOWCASES = ['bg/UniversalShowcase', 'bg/UniversalShowcase (1)', 'bg/UniversalShowcase (2)', 'bg/UniversalShowcase (3)'];

    var api = { MONSTER: MONSTER, ITEM: ITEM, GEM: GEM, DECO: DECO, STONES: STONES, OUT_OF_GEM: OUT_OF_GEM, PRICE_OK: PRICE_OK,
                CHEST: CHEST, STAR_GAP: STAR_GAP, STAR_W: STAR_W, STAR_PAD: STAR_PAD, STAR_ROW: STAR_ROW, STAR_VIS: STAR_VIS, STAR_GAP_VIS: STAR_GAP_VIS, FLAG_REMOVE_ADS: FLAG_REMOVE_ADS, SHOWCASE_DELAY: SHOWCASE_DELAY };
    api.rng = Math.random;

    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }   // ease mặc định DOTween (OutQuad)
    /** Random.Range(0, n) trên danh sách (n >= 1). */
    function pick(ids) { return ids[Math.floor(api.rng() * ids.length)]; }

    // ------------------------------------------------------------------ chữ
    function toast(s) {
        if (typeof NativeUtils !== 'undefined' && NativeUtils.showToast) NativeUtils.showToast(s);
        else cc.log('BM toast: ' + s);
    }
    /** Màu chữ giá trả bằng gem: thiếu gem -> outOfGemTextColor, đủ -> màu mặc định def. */
    function priceColor(price, def) { return BMProfile.gem() < price ? OUT_OF_GEM : def; }
    function textColor(node, c) { if (node && node._txt && node._txt.setTextColor) node._txt.setTextColor(c); }

    // ------------------------------------------------------------------ việc 19: video thưởng thay IAP (BMAdShop)
    var S2 = 'OfficialSpriteCollection2/';
    // mặt viên thuốc 4 trạng thái: xanh bóng / vàng bóng / biển teal lõm viền vàng (việc 17 kit_ibtn) / xám đá (Codex gen/fb0911c/kit_ads)
    var PILL = { ready: 'ib_green', cd: 'ib_yellow', out: 'ib_max', noad: 'ad_slate' };
    // viền chữ theo mặt nền (chữ trắng viền tối trên nền màu; vàng -> nâu như _WT_Y của bm_layout)
    var INK = { ready: '#1d4a0bff', cd: '#7a3906ff', out: '#0b2f37ff', noad: '#2f3a44ff', chip: '#071a22ff', stamp: '#7a1a14ff',
                bonus: '#6a3a05ff', plus: '#3a1d0cff' };
    var PILL_IH = 102, PILL_BD = [0.11, 0.11, 0, 0];     // ảnh ib_* / ad_slate cao 102 đơn vị, đầu tròn 11 % ngang (bm_layout _IB)
    var CHIP_IH = 45, CHIP_BD = [0.375, 0.375, 0, 0];    // chip_track 120 x 90 lưu x2 (OWN 0,5 -> 60 x 45), đầu tròn 37,5 %
    var STAMP_BD = [0.1, 0.1, 0.25, 0.25];               // ad_stamp: tấm đỏ đặc viền kem, góc bo ~ 10 % ngang / 25 % dọc ảnh
    var AD_LABEL = { out: { bundle: 'NEXT OFFER' }, noad: 'NO VIDEO' };
    var DIM = '#999999ff', GOLD = '#ffe18aff', TEAL = '#17505dff';
    // thẻ item video: icon theo itemConfig gốc (Meteor item_1, Freezer item_3, Revive item_2), LUCKY BOX = ad_lucky (Codex)
    var ITEM_ICON = [S2 + 'item_1', S2 + 'item_3', S2 + 'item_2', S2 + 'ad_lucky'];
    var ITEM_LABEL = ['Meteor', 'Freezer', 'Revive', 'Lucky Box'];
    var CARD_X = [-330, -110, 110, 330], CARD_S = 0.85;   // 4 thẻ một hàng cách 220, thẻ gốc 235 x 322 thu 0,85
    var FLY_DY = 500, FLY_R = 110, NONE = 36;            // CollectEffect item: tới (0, mép trên + 5 m), toả 1,1 m, không icon chữ

    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function mmss(ms) { var s = Math.ceil(ms / 1000); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); }
    function sfx(n) { if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play(n); }
    /** Nhãn Lilita trắng viền tối (chữ trên nền màu). o = {c, olw, oc, box, font}. */
    function lab(t, fs, o) {
        o = o || {};
        return BMArt.label(t, fs, { font: o.font || 'Lilita', c: o.c || WHITE, ol: [o.olw || 0.16, o.oc || INK.chip], box: o.box || null });
    }
    /** 9-slice ảnh cao ih (đơn vị thiết kế) kéo thành w x h: thu cả khung k = h / ih (đầu tròn không méo), thân kéo ngang. */
    function slice9(fr, w, h, ih, bd) {
        var k = h / ih;
        return BMArt.sliced(S2 + fr, [w / k, ih], bd, 4, [k, k]);
    }
    /** Bề ngang chữ Lilita cỡ fs (BMArt.tmpWidth: bảng xAdvance TMP; thiếu bảng / thiếu ccui ở test thì ước 0,58 x fs mỗi ký tự). */
    function textW(t, fs) {
        try { return BMArt.tmpWidth(t, 'Lilita', fs); } catch (e) { return String(t).length * fs * 0.58; }
    }
    /** Sprite co về cao hpx (đơn vị thiết kế). */
    function icon(fr, hpx) {
        var s = BMArt.sprite(fr), sz = BMArt.size(fr), k = sz.h > 0 ? hpx / sz.h : 1;
        s.setScale(s.getScaleX() * k, s.getScaleY() * k);
        return s;
    }
    /** Vị trí (px stage) của node. */
    function stagePos(host, n) {
        var st = host.stage;
        return st ? st.convertToNodeSpace(n.convertToWorldSpace(cc.p(0, 0))) : cc.p(0, 0);
    }
    // SDK quảng cáo (MyGameAds): như BMBattlePopups.rewardedReady / rewarded — chép ở đây vì Shop nạp trước file trận
    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }
    function adReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }
    /** Chiếu video: cb(got, shown) đúng một lần; đã chiếu thì về qua CasualAds.afterAd (chờ GL dựng lại surface). */
    function adShow(cb) {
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
    /** Trạng thái hiển thị của khoá: BMAdShop.state + 'noad' khi sẵn sàng mà SDK không có video. */
    function adState(key) {
        var st = BMAdShop.state(key);
        return st === 'ready' && !adReady() ? 'noad' : st;
    }
    /**
     * Nút video + chip hạn mức dùng chung (thẻ item, khay FREE GEMS / tim, gói ưu đãi). parent = node chứa (toạ độ o.x, o.y),
     * scope = Scope / Popup nhận chạm (có .on). o = {key, w, h (viên thuốc ngang 2,6-3,2 : 1), label: chữ khi sẵn sàng ("+20
     * <sprite=0>" — nút có số kèm icon), icon: khung icon đặt sau chữ (item: không có <sprite>), iconSs, chip: true -> chip "n/N
     * TODAY" (chipY / chipW / chipH), stampOn: node nhận tem (mặc định parent) tại stampX / stampY cỡ stampW x stampH xoay stampRot
     * (người gọi chọn để tem nằm TRỌN trong mặt thẻ / khung, cách mép >= 8), dimOn: [node hình] tô 60 % sáng khi hết lượt,
     * within, onTap(st), z}. Trả {node, pill, chip, refresh(), state, labels {ready, cd, out, noad, chip}}.
     * 4 trạng thái khác nhau rõ: SẴN SÀNG viên xanh bóng (ib_green) + icon video dl_video, thở nhẹ; ĐANG HỒI viên vàng (ib_yellow)
     * + đồng hồ ad_clock + mm:ss (chữ trắng viền nâu); HẾT LƯỢT biển teal lõm (ib_max) "TOMORROW" ("NEXT OFFER" gói) + tem đỏ ĐẶC
     * "DAILY LIMIT" / "OFFER DONE" (ad_stamp 9-slice, chữ trắng viền đỏ sẫm tự co giữa mặt tem) bung khi hiện; KHÔNG CÓ VIDEO viên
     * xám đá (ad_slate) "NO VIDEO".
     */
    function adWidget(parent, scope, o) {
        var w = o.w || 200, h = o.h || 60, key = o.key, root = new cc.Node(), pill = new cc.Node(), k;
        root.setName('bmAd');
        root.setPosition(o.x || 0, o.y || 0);
        parent.addChild(root, o.z === undefined ? 5 : o.z);
        root.addChild(pill, 0);
        var bg = {};
        for (k in PILL) { bg[k] = slice9(PILL[k], w, h, PILL_IH, PILL_BD); pill.addChild(bg[k], 0); }
        var fs = Math.round(h * 0.5), tw = w - 10;
        // sẵn sàng: icon video trái, chữ (+ icon item) dồn phải cho cân phần còn lại
        var vid = icon(S2 + 'dl_video', h * 0.6);
        vid.setPosition(-w * 0.5 + h * 0.56, 0);
        pill.addChild(vid, 1);
        var iw = o.icon ? BMArt.size(o.icon).w * (o.iconSs ? o.iconSs[0] : 1) : 0;
        var tReady = lab(o.label || 'WATCH', fs, { oc: INK.ready, box: [tw * 0.6, h, 4] });
        tReady.setPosition(h * 0.55 - (iw ? iw / 2 + 3 : 0), 0);
        pill.addChild(tReady, 1);
        var ic = null;
        if (o.icon) {
            ic = BMArt.sprite(o.icon, o.iconSs || [1, 1]);
            ic.setPosition(tReady.getPositionX() + textW(o.label || '', fs) / 2 + 6 + iw / 2, 0);
            pill.addChild(ic, 1);
        }
        var clock = icon(S2 + 'ad_clock', h * 0.68);
        clock.setPosition(-w * 0.5 + h * 0.56, 0);
        pill.addChild(clock, 1);
        var tCd = lab('00:00', fs, { oc: INK.cd, box: [tw * 0.6, h, 4] });
        tCd.setPosition(h * 0.5, 0);
        pill.addChild(tCd, 1);
        var tOut = lab(AD_LABEL.out[key] || 'TOMORROW', Math.round(fs * 0.86), { oc: INK.out, box: [tw, h, 4] });
        pill.addChild(tOut, 1);
        var tNo = lab(AD_LABEL.noad, Math.round(fs * 0.86), { oc: INK.noad, box: [tw, h, 4] });
        pill.addChild(tNo, 1);
        // chip "n/N TODAY": viên navy (chip_track) + icon video nhỏ + chữ trắng
        var chip = null, tChip = null;
        if (o.chip) {
            chip = new cc.Node();
            chip.setPosition(0, o.chipY === undefined ? -h * 0.5 - 24 : o.chipY);
            var cw = o.chipW || Math.round(w * 0.92), ch = o.chipH || 36;
            chip.addChild(slice9('chip_track', cw, ch, CHIP_IH, CHIP_BD), 0);
            var vb = icon(S2 + 'dl_video', ch * 0.7);
            vb.setPosition(-cw / 2 + ch * 0.66, 0);
            chip.addChild(vb, 1);
            tChip = lab('0/0 TODAY', Math.round(ch * 0.6), { box: [cw - ch * 1.4, ch, 4], olw: 0.14 });
            tChip.setPosition(ch * 0.55, 0);
            chip.addChild(tChip, 1);
            root.addChild(chip, 1);
        }
        // tem DAILY LIMIT: tấm đỏ đặc 9-slice cỡ stampW x stampH, chữ trắng viền đỏ sẫm tự co giữa mặt tem (lề 12 mỗi bên)
        var stampOn = o.stampOn || parent, stamp = null, dimOn = o.dimOn || [];
        function mkStamp() {
            stamp = new cc.Node();
            stamp.setName('bmStamp');
            var sw = o.stampW || 150, sh = o.stampH || 50, sfs = Math.round(sh * 0.56);
            stamp.addChild(BMArt.sliced(S2 + 'ad_stamp', [sw, sh], STAMP_BD, 4), 0);
            stamp.addChild(BMArt.text({ t: key === 'bundle' ? 'OFFER DONE' : 'DAILY LIMIT', f: 'Lilita', fs: sfs, c: WHITE, al: 5, wrap: 0,
                                        ol: [0.2, INK.stamp], auto: [10, sfs] }, [sw - 24, sh - 6, 4]), 1);
            stamp.setRotation(o.stampRot === undefined ? -8 : o.stampRot);
            stamp.setPosition(o.stampX || 0, o.stampY === undefined ? 0 : o.stampY);
            stampOn.addChild(stamp, 90);
            L.restamp(stamp);
        }
        function dim(on) {
            for (var i = 0; i < dimOn.length; i++) {
                var v = dimOn[i] && (dimOn[i]._vis || dimOn[i]);
                if (v && v.setColor) BMArt.tint(v, on ? DIM : WHITE);
            }
        }
        var cur = null, self = { node: root, pill: pill, chip: chip, state: null, labels: { ready: tReady, cd: tCd, out: tOut, noad: tNo, chip: tChip } };
        self.refresh = function () {
            var st = adState(key), used = BMAdShop.used(key), max = BMAdShop.max(key);
            // nhãn BMArt.label: setText của chính node (BMLayout.setText chỉ cho node bố cục có _txt)
            if (tChip) tChip.setText(used + '/' + max + (key === 'bundle' ? '' : ' TODAY'));
            if (st === 'cd') tCd.setText(mmss(BMAdShop.wait(key)));
            if (st === cur) return;
            cur = self.state = st;
            for (k in bg) bg[k].setVisible(k === st);
            tReady.setVisible(st === 'ready');
            vid.setVisible(st === 'ready');
            if (ic) ic.setVisible(st === 'ready');
            clock.setVisible(st === 'cd');
            tCd.setVisible(st === 'cd');
            tOut.setVisible(st === 'out');
            tNo.setVisible(st === 'noad');
            if (st === 'ready') { if (pill._fxB) L.fx.hold(pill, false); else L.fx.breathe(pill, 0.2); } else L.fx.hold(pill, true);
            dim(st === 'out');
            if (st === 'out') {
                if (!stamp) mkStamp();
                stamp.setVisible(true);
                L.fx.pop(stamp, 0, { from: 1.6, over: 0.94 });
            } else if (stamp) stamp.setVisible(false);
        };
        self.refresh();
        scope.on(pill, function () { if (o.onTap) o.onTap(self.state); }, { rect: [0, 0, w, h], down: 0.94, within: o.within || null });
        return self;
    }
    /**
     * Luồng video đổi hàng (thay purchase IAP; theo AdsShopItemManager.OnClickWatchAd gốc). o = {layer (tầng popup đang mở; thoại
     * SUCCESS ở tầng layer + 1, BlackCover ngay dưới nó), text(nth) -> chữ thoại SUCCESS (null = không thoại), grant(nth) cộng hàng
     * + hiệu ứng (sau OK / chạm nền), onEnd(ok)}.
     *  - không mở được video (no-fill lúc bấm): gỡ lớp phủ, toast; KHÔNG trừ lượt, không hồi
     *  - bỏ ngang: gỡ lớp phủ, BMAdShop.cancel (hồi, không trừ lượt)
     *  - xem hết: cover.hold, BMAdShop.use -> nth (lượt thứ mấy); sfx_buy_gem; thoại SUCCESS rồi grant(nth) (hoặc grant ngay)
     * Bấm lúc chưa sẵn sàng: hết lượt -> toast "Daily limit reached..."; đang hồi -> "Next video in mm:ss"; không video -> toast
     * gốc "No video available...". Trả true nếu đã mở video.
     */
    function watchFor(host, key, o) {
        o = o || {};
        var st = adState(key);
        if (st === 'out') { toast(key === 'bundle' ? 'Offer complete! Come back next time.' : 'Daily limit reached, come back tomorrow!'); return false; }
        if (st === 'cd') { toast('Next video in ' + mmss(BMAdShop.wait(key))); return false; }
        if (st === 'noad') { toast('No video available, please try again later'); return false; }
        sfx('sfx_click_positive');
        var dl = (o.layer || 0) + 1, cover = B.blackCover(host, L.layerZ(host, dl) - 1);
        function end(ok) { if (o.onEnd) o.onEnd(ok); }
        adShow(function (got, shown) {
            if (!shown) { cover.close(); cover = null; toast('No video available, please try again later'); end(false); return; }
            if (!got) { cover.close(); cover = null; BMAdShop.cancel(key); end(false); return; }
            var nth = BMAdShop.use(key);
            sfx('sfx_buy_gem');
            var txt = o.text ? o.text(nth) : null;
            function give() { if (cover) { cover.close(); cover = null; } if (o.grant) o.grant(nth); end(true); }
            if (!txt) { give(); return; }
            cover.hold();
            B.dialog(host, { text: txt, ok: 'OK', mood: 1, layer: dl, onOk: give, onCancel: give });
        });
        return true;
    }
    /** ObjectPool.Spawn(mẫu): bản sao giữ tỉ lệ / màu cục bộ của mẫu (CollectEffect). */
    function copier(s) {
        if (!s || !s._def) return null;
        return function () {
            var k = L.build(s._def, {});
            k.setVisible(true);
            return k;
        };
    }
    /** Item bay từ thẻ lên mép trên (ItemShopItemManager.OnPurchaseProcessed: CollectEffect "+1", 1 bản sao icon, toả 1,1 m). */
    function itemFly(host, card, k, z) {
        var ic = L.find(card, 'gemPackIcon'), p = stagePos(host, card);
        var make = copier(ic) || function () { return BMArt.sprite(ITEM_ICON[k], [1.3, 1.3]); };
        B.collect(host, { x: p.x, y: p.y, tx: 0, ty: host.hy + FLY_DY, q: 1, n: 1, r: FLY_R, type: NONE, make: make, z: z || 10 });
    }
    /**
     * Thẻ item video k (0..2 +1 Meteor / Freezer / Revive, 3 LUCKY BOX = +1 ngẫu nhiên) trên thẻ itemShopItem có sẵn của prefab
     * (Shop: ItemSection; trận: BuyItemPopup — icon / tên LUCKY BOX đặt ở bm_layout RESKIN_NODE): giá tắt, số lượng prefab tắt,
     * "+1" góc phải trên icon, nút video "+1 <icon>" ngay trên dải giá vàng, chip n/N TODAY dưới mép thẻ, tem DAILY LIMIT giữa
     * thẻ (icon + "+1" mờ 60 %). o = {layer, within, z (hiệu ứng bay), onGot(id), onEnd(ok)}. Chạm cả thẻ (bgBtn) cũng là xem video như
     * OnClickBuy gốc. Trả widget.
     */
    function adCard(host, card, scope, k, o) {
        o = o || {};
        if (!card) return null;
        var key = 'item' + k, price = L.find(card, 'price'), qty = L.find(card, 'TextMeshPro'), ic = L.find(card, 'gemPackIcon');
        if (price) price.setVisible(false);
        if (qty) qty.setVisible(false);
        L.setText(L.find(card, 'gemPackName'), ITEM_LABEL[k]);
        var plus = lab('+1', 44, { oc: INK.plus, olw: 0.3 });
        plus.setPosition(68, 52);
        card.addChild(plus, 8);
        var tap = function () { watchItem(host, card, k, o); };
        card.ad = adWidget(card, scope, {
            key: key, x: 0, y: -112, w: 200, h: 64, label: '+1', icon: ITEM_ICON[k], iconSs: [0.42, 0.42],
            chip: true, chipY: -58, chipW: 176, chipH: 36, stampOn: card, stampY: 30, stampW: 170, stampH: 54, stampRot: -8,
            dimOn: [ic, plus], within: o.within, onTap: tap
        });
        var bg = L.find(card, 'bgBtn');
        if (bg) scope.on(bg, tap, { within: o.within || null });
        return card.ad;
    }
    function watchItem(host, card, k, o) {
        watchFor(host, 'item' + k, {
            layer: o.layer,
            text: function () {
                var id = card._got = BMAdShop.itemOf(k, api.rng);
                return (k === 3 ? 'LUCKY BOX opened: ' : "You've watched a video and received ") + '1 ' + BMAdShop.ITEM_NAME[id] + '!';
            },
            grant: function () {
                var id = card._got === undefined ? BMAdShop.itemOf(k, api.rng) : card._got;
                card._got = undefined;
                // GameTools.AddItemQuantity: chỉ số 0 / 1 / 2 -> mItem 33 / 34 / 35
                BMProfile.addItem(BMProfile.METEOR + id, 1);
                B.trigger(EV.ITEM);
                itemFly(host, card, k, o.z);
                if (card.ad) card.ad.refresh();
                if (o.onGot) o.onGot(id);
            },
            onEnd: function (ok) { if (card.ad) card.ad.refresh(); if (o.onEnd) o.onEnd(ok); }
        });
    }
    /**
     * Khay video (ô frame_shop_watch 554 x 347 như thẻ rương chìa): "Watch a video for" (NotoSans teal trên nền kem) trên, nút
     * "+N <icon>" giữa, chip n/N TODAY dưới, dòng bonus vàng ("+50 BONUS included!" khi lượt gem kế có bonus); hết lượt thì tem
     * DAILY LIMIT nằm chỗ dòng chữ trên (trong lòng khay). o = {key ('gem' | 'heart'), x, y, z, amount() -> số của lượt kế, sprite
     * (chỉ số <sprite>: 0 gem / 2 tim), within, onTap}. Trả widget (refresh() cập nhật cả số / bonus; .dock = node khay).
     */
    function adDock(host, parent, scope, o) {
        var dock = new cc.Node(), W = 554;
        dock.setName('bmDock');
        dock.setPosition(o.x || 0, o.y || 0);
        parent.addChild(dock, o.z === undefined ? 2 : o.z);
        dock.addChild(BMArt.sprite(S2 + 'frame_shop_watch', [2.1, 1.719]), 0);
        var head = BMArt.label('Watch a video for', 34, { c: TEAL, box: [W - 60, 60, 4] });
        head.setPosition(0, 104);
        dock.addChild(head, 1);
        var bonus = lab('', 26, { c: GOLD, oc: INK.bonus });
        bonus.setPosition(0, -114);
        dock.addChild(bonus, 1);
        var w = adWidget(dock, scope, {
            key: o.key, x: 0, y: 24, w: 260, h: 82, label: '+' + o.amount() + ' <sprite=' + o.sprite + '>', chip: true, chipY: -64,
            chipW: 230, chipH: 40, stampOn: dock, stampY: 104, stampW: 300, stampH: 60, stampRot: 0, within: o.within, onTap: o.onTap
        });
        var base = w.refresh, lastN = null;
        w.refresh = function () {
            base();
            var n = o.amount(), bn = o.key === 'gem' ? BMAdShop.nextBonus() : 0;
            if (n !== lastN) { lastN = n; w.labels.ready.setText('+' + n + ' <sprite=' + o.sprite + '>'); }
            head.setVisible(w.state !== 'out');      // tem DAILY LIMIT đè chỗ dòng "Watch a video for"
            var bt = bn && w.state !== 'out' ? '+' + bn + ' BONUS included!' : '';
            if (bonus.getText() !== bt) { bonus.setText(bt); if (bt) L.fx.pop(bonus, 0, { from: 0.5 }); }
        };
        w.refresh();
        w.dock = dock;
        return w;
    }
    /**
     * FREE GEMS (thẻ Shop + đảo gem tab Home, chung khoá 'gem'): video xong -> thoại "Thank you..." -> +gemAmount(lượt), sự kiện 6,
     * gem bay (o.from = node xuất phát qua host.gemFly, không có thì CollectEffect giữa màn về thanh gem). o = {layer, from, onDone(n), onEnd}.
     */
    function watchGem(host, o) {
        o = o || {};
        return watchFor(host, 'gem', {
            layer: o.layer,
            text: function (nth) { return 'Thank you. Here is your free ' + BMAdShop.gemAmount(nth) + ' gems!'; },
            grant: function (nth) {
                var n = BMAdShop.gemAmount(nth);
                BMProfile.addGem(n);
                B.trigger(EV.GEM);
                if (o.from && host.gemFly) host.gemFly(o.from, n, 9, 1.1);
                else B.collect(host, { x: 0, y: 0, to: 'gem', q: n, n: 6, r: 100, type: 0 });
                if (o.onDone) o.onDone(n);
            },
            onEnd: o.onEnd
        });
    }
    /** +5 tim (AddHeartPopup): video xong -> thoại -> AddHeart, sự kiện 14. o = {layer, onDone(q), onEnd}. */
    function watchHeart(host, o) {
        o = o || {};
        return watchFor(host, 'heart', {
            layer: o.layer,
            text: function () { return "You've watched a video and received " + BMRules.ADSHOP.heart.qty + ' hearts!'; },
            grant: function () {
                var q = BMRules.ADSHOP.heart.qty;
                BMProfile.addHeart(q);
                B.trigger(EV.HEART);
                if (o.onDone) o.onDone(q);
            },
            onEnd: o.onEnd
        });
    }

    // ------------------------------------------------------------------ thoại / popup thưởng
    function outOfGem(host, layer) {
        return B.dialog(host, {
            text: 'NOT ENOUGH GEM! VISIT SHOP TO GET SOME MORE?', ok: 'OK', mood: 1, layer: layer || 0,
            onOk: function () { if (host.openShop) host.openShop(); }
        });
    }
    function reward(host, o) {
        if (typeof BMRewardPopup !== 'undefined' && BMRewardPopup && BMRewardPopup.open) return BMRewardPopup.open(host, o);
        cc.log('BMShopPopups: chua co BMRewardPopup, ap thuong thang');
        if (typeof BMEconomy !== 'undefined') BMEconomy.applyRewards(o.rewards || []);
        B.trigger(EV.HEART);
        if (host.refreshTop) host.refreshTop();
        if (o.onClose) o.onClose();
        return null;
    }

    // ------------------------------------------------------------------ UniversalItem + sao
    function setStar(star, on) {
        var s = L.find(star, 'Sprite0');
        if (!s) return;
        B.setSprite(s, on ? STAR_ON : STAR_OFF);
        if (s._vis) BMArt.tint(s._vis, WHITE);
    }
    function stars(node, cur, max) {
        if (!node) return;
        var list = node._stars, i, x;
        if (!list) {
            var s0 = L.find(node, 'StarManager');
            list = node._stars = s0 ? [s0] : [];
            node._starY = s0 ? s0.getPositionY() : 0;
        }
        if (!list.length) return;
        // AddStar 0x41DF64: bản sao mẫu cùng cha
        while (list.length < max) {
            var k = L.build(list[0]._def, {});
            node.addChild(k, L.zOrder(list[0]._def));
            L.restamp(k);
            list.push(k);
        }
        // reskin (anh 06/11 đợt 4: "sao bị đè vào nhau"): sao reskin to hơn sao gốc (~46 px trong StarListManager) mà khoảng
        // cách gốc 25 -> chồng nhau. Giãn tới STAR_W + STAR_PAD, dải sao quá STAR_ROW (nhiều sao tối đa) thì thu cả sao lẫn khoảng
        if (node._starS === undefined) node._starS = list[0].getScaleX();
        var sk = Math.min(STAR_W + STAR_PAD, STAR_ROW / Math.max(1, max)) / (STAR_W + STAR_PAD);
        var gap = (STAR_VIS + STAR_GAP_VIS) * sk;
        x = (max - 1) * gap * -0.5;
        for (i = 0; i < list.length; i++) { list[i].setPosition(x, node._starY); list[i].setScale(node._starS * sk); x += gap; }
        for (i = max; i < list.length; i++) list[i].setVisible(false);
        for (i = 0; i < max; i++) { list[i].setVisible(true); setStar(list[i], true); }
        for (i = Math.max(0, cur); i < max; i++) setStar(list[i], false);
    }
    function item(node, type, id) {
        if (!node) return node;
        if (type !== MONSTER) return B.item(node, id);
        var sw = L.find(node, 'scaleWrapper'), is = L.find(sw, 'itemSprite'), tk = L.find(sw, 'tokenItem');
        var cage = L.find(sw, 'monsterQuestCage');
        if (is) is.setVisible(false);
        if (cage) cage.setVisible(false);
        if (!tk) return node;
        tk.setVisible(true);
        B.setSprite(tk, 'PokemonCollection/p' + id);
        if (tk._vis) BMArt.tint(tk._vis, WHITE);
        // GameTools.GetPokemonCurStar + DatabaseCenter.GetMaxStar
        if (typeof BMRules !== 'undefined' && BMData.match[id]) {
            stars(L.find(tk, 'StarListManager (2)') || L.find(tk, 'StarListManager'), BMProfile.star(id), BMRules.maxStar(id));
        }
        return node;
    }

    // ------------------------------------------------------------------ UniversalShowcase
    function Showcase(node) {
        this.node = node;
        this.item = L.find(node, 'UniversalItem');
        this.text = L.find(node, 'quantityTExt');
        this.ids = [];
        this.type = ITEM;
        this.cd = 0;
        this.cur = -1;
    }
    Showcase.prototype = {
        init: function (type, qty, name, ids) {
            this.ids = ids || [];
            this.type = type;
            L.setText(this.text, qty + '\n<size=35%>' + name);
            // danh sách rỗng: gốc ném lỗi (Random.Range(0, 0) -> chỉ số 0); clone giữ hình prefab
            if (this.ids.length) { this.cur = pick(this.ids); item(this.item, type, this.cur); }
            this.cd = SHOWCASE_DELAY;
            return this;
        },
        update: function (dt) {
            if (!this.node) return;
            this.cd -= dt;
            if (!(this.cd < 0)) return;
            if (this.ids.length) this.change(pick(this.ids));
            this.cd = SHOWCASE_DELAY;
        },
        change: function (id) {
            var it = this.item, type = this.type, sw = L.find(it, 'scaleWrapper'), self = this;
            if (!it) return;
            this.cur = id;
            // DOFade(0,5): màu tk2d -> Color32 alpha (byte)(0,5 x 255) = 127
            ['itemSprite', 'tokenItem'].forEach(function (k) {
                var n = L.find(sw, k);
                if (n && n.isVisible() && n._vis) n._vis.runAction(oq(cc.fadeTo(0.2, 127)));
            });
            it.runAction(cc.sequence(cc.delayTime(0.23), cc.callFunc(function () {
                if (self.cur !== id) return;
                item(it, type, id);
                it.setScale(1.1);
                it.runAction(oq(cc.scaleTo(0.3, 1)));
            })));
        }
    };

    function monsterList(types) {
        if (typeof BMEconomy === 'undefined') return [];
        var all = BMEconomy.starTypeAll(), out = [], i, k, l;
        for (i = 0; i < (types || []).length; i++) {
            l = all[types[i]];
            if (!l) continue;
            for (k = l.length - 1; k >= 0; k--) out.push(l[k]);
        }
        return out;
    }

    // ------------------------------------------------------------------ BuyMonsterPopup
    /**
     * BuyMonsterPopupManager (prefab buymonsterpopup, z -7, pb transparent bg / bg), mở từ MonsterShopItemManager.OnClickBuy
     * (OpenBuyMonsterPopupCmd, tầng 0). slot = shopSlot = chỉ số MatchChestData (0 Treasure / 1 Magic / 2 Mystic).
     *   Init 0x2C5FC8: EssentialInit có hiệu ứng + SpawnPopupEffect (cả popup trượt từ trên 0,2 s); slot 2 "GOLDEN CHEST"
     *     chest_31 / chest_32 RewardSource 4, slot 1 "SILVER CHEST" 21 / 22 nguồn 3, slot 0 "BRONZE CHEST" 11 / 12 nguồn 2;
     *     items[0] Init(ITEM, orbquan, "PARK DECO", DECO), items[2] Init(MONSTER, normtokenquan, "COMMON TOKENS",
     *     GetMonsterListByStarType(normtype)), items[3] Init(MONSTER, raretokenquan, "RARE TOKENS", ...(raretype)),
     *     items[1] Init(ITEM, stonequan[0] + stonequan[1], "ENHANCE STONES", STONES) — đúng thứ tự gọi gốc.
     *   SetPriceText 0x2C66B0 (chỉ lúc mở): giá + "<sprite=0>", thiếu gem đỏ outOfGemTextColor, đủ tím (137, 18, 161).
     *   OnClickBuy 0x2C68C0: thiếu gem -> OutOfGemPopup tầng layer + 1 rồi sfx_not_enough_gem; đủ -> SubtractGem, sự kiện 6,
     *     sfx_buy_confirm, GetChestRewardList -> UniversalRewardPopup (nguồn rương, bonus false, tầng max(3, layer + 1)).
     *     Popup mua VẪN MỞ (mua tiếp được), chữ giá không tô lại.
     *   OnClickClosePopup 0x2C6D58: nền trong suốt + nút X.
     * innerBg (BoxCollider không tk2dUIItem) chặn chạm xuống nền trong suốt: chạm thân hộp không đóng popup như tk2d gốc.
     */
    function buyMonster(host, slot, layer) {
        layer = layer || 0;
        var c = CHEST[slot], data = BMData.chests[slot], price = data.price, P = BMProfile, i;
        var p = B.open(host, 'buymonsterpopup', { layer: layer, spawn: true });
        B.setSprite(p.find('bg/chest'), 'OfficialBackgroundCollection2/' + c.sp);
        B.setSprite(p.find('bg/chest/chestPart2'), 'OfficialBackgroundCollection2/' + c.sp2);
        p.text('bg/chest/chestName', c.name);
        var pt = p.find('bg/BuyButton/priceText');
        L.setText(pt, price + '<sprite=0>');
        textColor(pt, priceColor(price, PRICE_OK));
        var sc = [];
        for (i = 0; i < SHOWCASES.length; i++) sc.push(new Showcase(p.find(SHOWCASES[i])));
        sc[0].init(ITEM, data.orb, 'RANCH DECO', DECO);
        sc[2].init(MONSTER, data.ntok, 'COMMON TOKENS', monsterList(data.ntype));
        sc[3].init(MONSTER, data.rtok, 'RARE TOKENS', monsterList(data.rtype));
        sc[1].init(ITEM, data.stone[0] + data.stone[1], 'ENHANCE STONES', STONES);
        p.showcases = sc;
        p.tick = function (dt) {
            if (p.closed) return;
            for (var k = 0; k < sc.length; k++) sc[k].update(dt);
        };
        p.node.schedule(p.tick, 0);
        function buy() {
            if (p.closed) return;
            if (P.gem() < price) {
                outOfGem(host, layer + 1);
                if (typeof BMSound !== 'undefined') BMSound.play('sfx_not_enough_gem');
                return;
            }
            if (typeof BMEconomy === 'undefined') return;
            var list = BMEconomy.buyChest(slot, api.rng);
            if (!list) return;
            B.trigger(EV.GEM);
            if (typeof BMSound !== 'undefined') BMSound.play('sfx_buy_confirm');
            reward(host, { rewards: list, source: c.src, title: null, bonus: false, layer: Math.max(3, layer + 1) });
        }
        p.buy = buy;
        var close = function () { p.close(); };
        // đăng ký theo thứ tự chồng collider gốc (sau = trên): nền trong suốt < innerBg < nút X / BUY
        p.on('transparent bg', close);
        var inner = p.find('bg/innerBg');
        if (inner && inner._def && inner._def.box) p.on(inner, function () {}, { rect: inner._def.box, press: false });
        p.on('bg/closeBtn', close);
        p.on('bg/BuyButton', buy);
        // wow 05/11: khung trượt + rơi như gốc; rương bung + loé, 4 ô quà bung so le, BUY thở + vệt sáng
        L.fx.head(p.find('bg/chest'), BM_FX.LAND, { dy: 40 });
        L.fx.popup(p, { t0: BM_FX.LAND + 0.1, items: SHOWCASES.map(function (s) { return p.find(s); }), main: p.find('bg/BuyButton') });
        return p;
    }

    api.toast = toast;
    api.priceColor = priceColor;
    api.textColor = textColor;
    api.adReady = adReady;
    api.adShow = adShow;
    api.adState = adState;
    api.adWidget = adWidget;
    api.watchFor = watchFor;
    api.adCard = adCard;
    api.adDock = adDock;
    api.watchGem = watchGem;
    api.watchHeart = watchHeart;
    api.itemFly = itemFly;
    api.mmss = mmss;
    api.CARD_X = CARD_X;
    api.CARD_S = CARD_S;
    api.ITEM_ICON = ITEM_ICON;
    api.ITEM_LABEL = ITEM_LABEL;
    api.outOfGem = outOfGem;
    api.reward = reward;
    api.item = item;
    api.stars = stars;
    api.Showcase = Showcase;
    api.monsterList = monsterList;
    api.buyMonster = buyMonster;
    return api;
})();
