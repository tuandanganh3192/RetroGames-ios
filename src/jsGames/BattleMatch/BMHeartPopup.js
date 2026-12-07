// FILE: src/jsGames/BattleMatch/BMHeartPopup.js
/**
 * BMHeartPopup — AddHeartPopup của Battle Match (bản sao Battle Match 3): popup thêm tim dựng từ prefab gốc addheartpopup
 * (BMLayoutData), theo mã gốc decompiled/_global (dẫn Lớp.Hàm + RVA). Nạp sau BMLayout / BMPopups: lúc nạp gắn
 * BMPopups.hooks.addHeart; BMShopPopups, BMAdShop, BMProfile, BMData chỉ đọc lúc gọi.
 *
 *   open(host, showOut, layer)  = BMPopups.hooks.addHeart = SignalManager.OpenAddHeartPopup 0x486C3C với
 *                         AddHeartPopupData(showOutOfHeartText, layerZ) (.ctor 0x2A67E4). host = sảnh BMLobby (stage, input,
 *                         hy, hx, topZ, pushPopup). Trả popup (BMLayout.Popup).
 * Người mở (gốc, chỉ ở StartScene): HeartBar.OnAddHeartClicked 0x3D2694 (thanh tim sảnh: (false, tầng 2) —
 *   BMLobby: BMPopups.addHeart(lobby, false, 2)) và LevelMapPopupManager.OnBattleBtnClicked / OnQuickLootBtnClicked thiếu tim
 *   ((true, tầng LevelMap + 1)). MatchScene không có HeartBar / LevelMap: trận không bao giờ mở popup này.
 *
 * AddHeartPopupManager.Init 0x2A6810 (SignalManager chép nguyên thân hàm): EssentialInit CÓ hiệu ứng (rơi + punch,
 *   BMLayout.Popup); outOfHeartText ("Not enough hearts") SetActive(showOutOfHeartText); nghe 14 (OnHeartQuantityChanged);
 *   UpdateData; heartText "{0}/{1}" (tim, max).
 *   VIỆC 19 (anh 09/11/2026, bỏ IAP -> video thưởng; cơ chế như Monster Hunter đợt 13): 3 thẻ gói tim 30 / 90 / 350 (sku 16 /
 *   17 / 18, ItemShopItemManager effectOnly) bỏ (bm_layout off); thay bằng MỘT khay video BMShopPopups.adDock "Watch a video for
 *   +5 <tim>" + chip "n/8 TODAY" (BMAdShop 'heart': 8 lượt / ngày, hồi 1 phút; tim cộng ngay qua BMShopPopups.watchHeart ->
 *   AddHeart + sự kiện 14, popup vẽ lại), tiêu đề ad_title_hearts (Codex), tim to bên trái thở nhẹ. Không còn 4001 / toast.
 * UpdateData 0x2A6E14: max = GetMaxHeart, cur = GetHeart, countdownRecoverText bật khi cur < max, heartRecoInSec = 480
 *   (hằng 0x1E0); cur < max thì countdown = 480 - fmodf(số giây từ mốc HEARDLTIME, 480) + 5. Ghidra ghi
 *   "TotalMinutes_impl" nhưng lệnh gọi 0x2A7050 nhảy tới 0xCBF9C0 = ticks / 1e7 = TotalSeconds (kiểm capstone: hằng
 *   0xCBF9E8 = 1e7; TotalMinutes thật 0xCBF990 chia 6e8) — y như HeartBar của sảnh.
 * Update 0x2A6AB0 (chỉ khi cur < max): countdown -= dt; <= 0 thì cur = GetHeart, "{0}/{1}", countdown = 480,
 *   countdownRecoverText bật theo cur < max (max không đọc lại). Rồi textUpdateCd -= dt; <= 0 thì countdownRecoverText =
 *   "{0:D2}:{1:D2}" ((int)countdown / 60, (int)countdown % 60), textUpdateCd = 1. Time.deltaTime kẹp 1/3 s (maximumDeltaTime).
 *   Việc 19: cùng nhịp 1 s vẽ lại nút video (đồng hồ hồi mm:ss, chip, trạng thái).
 * OnHeartQuantityChanged 0x2A6A94 (sự kiện 14) và OnApplicationFocus(true) 0x2A7154 ('game_on_show'): UpdateData + "{0}/{1}".
 *   VIỆC 20 (5) (máy v57): thanh tim riêng của popup tắt, bản sao viên tim HUD đặt trùng viên HUD trên lớp tối (p.hud /
 *   p.hudT), đồng hồ "Next heart in mm:ss" trong khung dưới tim to (p.nextT) — xem chú thích hằng HUD_DEF / NEXT_*.
 * Đóng: chạm "transparent Bg" (ClosePopup; nền phủ cả màn, khung frame_shop_small không có collider nên chạm khung ngoài khay
 *   cũng đóng — khay nằm gần camera hơn nền nên chạm khay là xem video). ClosePopup 0x2A70B8: thôi nghe 14 + 1001, sự kiện 3,
 *   lớp tối tắt, punch (0,2, -0,2) 0,3 s rồi bay lên một màn 0,15 s (BMLayout.Popup + host.pushPopup). ChangeTabView 1001:
 *   PopupBase.OnHandleChangeTabView = ClosePopup (popup này không đè) — sảnh lo. Phím back (gốc không bắt): đóng như popup sảnh khác.
 * Clone:
 *   - Đăng ký 14 thuộc popup (BMPopups.on(id, fn, popup)): đóng là gỡ (sảnh offOwner).
 * Lỗi gốc đã sửa:
 *   1. Mở lại popup (instance lấy lại từ pool) thì đồng hồ giữ chữ của lần mở trước tới lượt cập nhật kế (textUpdateCd không
 *      đặt lại, tới 1 s; lần mở đầu thì khung đầu còn chữ mẫu "00:45" của prefab): ở đây ghi đồng hồ ngay lúc mở.
 */
var BMHeartPopup = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV;
    var KEY = 'addheartpopup';
    var RECO = 480;                     // heartRecoInSec (hằng 0x1E0, không đọc MatchConstants)
    var BAR = 'layout/upperBg/heart bar/';
    var OUT_TEXT = 'layout/upperBg/outOfHeartText';
    var DT_MAX = 1 / 3;                 // Time.maximumDeltaTime
    var HEART_SPRITE = 2;               // <sprite=2> = icon chữ tim (ITEM_TEXT[21])
    var BIG_HEART = [-278, -30], DOCK = [180.2, -22.8];   // tim to bên trái + khay (như thẻ rương chìa của Shop)
    var HEART_SS = 3.4;                 // OfficialBackgroundCollection/HEART (43,9 x 38,3) x 3,4 ~ 150 x 130
    // fb0911 việc 20 (5) (máy v57: thanh tim riêng của popup giữa trên + viên tim HUD mờ dưới lớp tối = HAI bộ đếm): thanh
    // prefab (layout/upperBg/heart bar) tắt; dựng BẢN SAO viên tim HUD (cùng def StartScene heartBtn: khung, cỡ, chữ y hệt)
    // đặt TRÙNG viên HUD trên stage, trên lớp tối (z popup + 1) -> mọi tỉ lệ chỉ một bộ đếm, sáng. Đồng hồ hồi tim vào trong
    // khung: "Next heart in mm:ss" NotoSans teal dưới tim to (ẩn khi đầy). Host không có viên tim HUD -> thanh prefab như cũ.
    var HUD_DEF = 'tk2dCamera/Anchor (UpperLeft)/heartBtn', HUD_TXT = 'heartQuantityText';
    var NEXT_AT = [-278, -140], NEXT_FS = 28, NEXT_BOX = [330, 44, 4], NEXT_C = '#17505dff';

    var api = { KEY: KEY, RECO: RECO, BAR: BAR, DT_MAX: DT_MAX, HEART_SPRITE: HEART_SPRITE };
    /** Time.time (giây). */
    api.time = function () { return BMProfile.now() / 1000; };

    function d2(n) { return n < 10 ? '0' + n : String(n); }
    /** "{0:D2}:{1:D2}" với (int)countdown / 60, (int)countdown % 60 (Update ghi sau khi đã nạp lại: countdown > 0). */
    function clock(cd) {
        var c = Math.floor(Math.max(0, cd));
        return d2(Math.floor(c / 60)) + ':' + d2(c % 60);
    }
    function shopPopups() { return typeof BMShopPopups !== 'undefined' && BMShopPopups ? BMShopPopups : null; }
    function adShop() { return typeof BMAdShop !== 'undefined' && BMAdShop ? BMAdShop : null; }

    function open(host, showOut, layer) {
        layer = layer === undefined ? 2 : layer;
        var P = BMProfile, p = B.open(host, KEY, { layer: layer }), sp = shopPopups(), A = adShop();
        L.fitLayouts(p.node, host.hy, host.hx);
        var heartT = p.find(BAR + 'heartQuantity'), cdT = p.find(BAR + 'countdown'), content = p.find('content');
        p.show(OUT_TEXT, !!showOut);
        var st = { max: 0, cur: 0, cd: 0, tcd: 0 };
        // việc 20 (5): bản sao viên tim HUD trùng chỗ viên HUD, trên lớp tối; thanh prefab tắt
        var hudSrc = host.bars && host.bars.heart && host.bars.heart.node, hud = null, hudT = null, nextT = null;
        if (hudSrc && host.stage && L.shown(hudSrc) && L.def) {
            var hd = L.def('StartScene', HUD_DEF);
            if (hd) {
                hd = JSON.parse(JSON.stringify(hd));
                delete hd.btn;
                delete hd.box;
                hud = L.build(hd);
                var at = host.stage.convertToNodeSpace(hudSrc.convertToWorldSpace(cc.p(0, 0)));
                hud.setPosition(at.x, at.y);
                host.stage.addChild(hud, p.z + 1);
                L.restamp(hud);
                hudT = L.find(hud, HUD_TXT);
                p.show('layout/upperBg/heart bar', false);
            }
        }
        if (hud && content && BMArt.label) {
            nextT = BMArt.label('', NEXT_FS, { c: NEXT_C, box: NEXT_BOX });
            nextT.setPosition(NEXT_AT[0], NEXT_AT[1]);
            nextT.setVisible(false);
            content.addChild(nextT, 2);
        }
        p.hud = hud; p.hudT = hudT; p.nextT = nextT;

        function heartText() {
            L.setText(heartT, st.cur + '/' + st.max);
            if (hudT) L.setText(hudT, st.cur + '/' + st.max);
        }
        /** Đồng hồ: prefab countdown (thanh cũ) + dòng "Next heart in mm:ss" trong khung (việc 20), ẩn khi đầy. */
        function clockText() {
            var on = st.cur < st.max;
            if (cdT) cdT.setVisible(on);
            if (nextT) nextT.setVisible(on);
            if (!on) return;
            L.setText(cdT, clock(st.cd));
            if (nextT) nextT.setText('Next heart in ' + clock(st.cd));
        }
        /** UpdateData 0x2A6E14. */
        function data() {
            st.max = P.maxHeart();
            st.cur = P.heart();
            if (cdT) cdT.setVisible(st.cur < st.max);
            if (nextT) nextT.setVisible(st.cur < st.max);
            if (st.cur < st.max) st.cd = RECO - P.heartSecs() % RECO + 5;
        }
        /** Update 0x2A6AB0 (+ việc 19: nút video vẽ lại cùng nhịp 1 s). */
        function tick(dt) {
            dt = Math.min(dt, DT_MAX);
            if (st.cur < st.max) {
                st.cd -= dt;
                if (st.cd <= 0) {
                    st.cur = P.heart();
                    heartText();
                    st.cd = RECO;
                    if (cdT) cdT.setVisible(st.cur < st.max);
                    if (nextT) nextT.setVisible(st.cur < st.max);
                }
            }
            st.tcd -= dt;
            if (st.tcd <= 0) {
                clockText();
                if (p.ad) p.ad.refresh();
                st.tcd = 1;
            }
        }
        /** OnHeartQuantityChanged 0x2A6A94 / OnApplicationFocus(true) 0x2A7154. */
        function changed() {
            if (p.closed) return;
            data();
            heartText();
            if (p.ad) p.ad.refresh();
        }
        function close() { if (!p.closed) p.close(); }

        // nền (ClosePopup) đăng ký TRƯỚC khay: chạm trùng thì khay (đăng ký sau, gần camera hơn) thắng
        p.bind({ ClosePopup: close });
        // việc 19: tim to bên trái + khay video (thay 3 thẻ gói tim)
        var big = BMArt.sprite('OfficialBackgroundCollection/HEART', [HEART_SS, HEART_SS]);
        big.setPosition(BIG_HEART[0], BIG_HEART[1]);
        if (content) content.addChild(big, 2);
        p.heartIcon = big;
        p.ad = null;
        if (sp && sp.adDock && A && content) {
            p.ad = sp.adDock(host, content, p, {
                key: 'heart', x: DOCK[0], y: DOCK[1], sprite: HEART_SPRITE, z: 3,
                amount: function () { return BMRules.ADSHOP.heart.qty; },
                onTap: function () {
                    if (p.closed) return;
                    sp.watchHeart(host, { layer: layer, onDone: function () { if (!p.closed && p.ad) p.ad.refresh(); },
                                          onEnd: function () { if (!p.closed && p.ad) p.ad.refresh(); } });
                }
            });
        } else cc.log('BMHeartPopup: chua co BMShopPopups / BMAdShop, khong co nut video');
        B.on(EV.HEART, changed, p);
        var lis = cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_show',
            callback: function () { changed(); }
        });
        cc.eventManager.addListener(lis, p.node);
        B.whenClosed(p, function () {
            B.unlisten(lis);
            B.offOwner(p);
            if (hud) hud.removeFromParent(true);
        });
        p.node.schedule(function (dt) { if (!p.closed) tick(dt); }, 0);
        p.onBack = close;
        data();
        heartText();
        // lỗi gốc 1: đồng hồ ghi luôn lúc mở (như Update đầu tiên với textUpdateCd = 0)
        tick(0);
        p.heart = { st: st, tick: tick, changed: changed };
        // wow 05/11: thanh tim trượt xuống, tiêu đề + tim + khay bung so le, tim to thở lệch nhịp
        var F = L.fx;
        F.slide(p.find('layout/upperBg'), 0, 240, 0.02);
        F.popup(p, { items: [p.find('content/Sprite8'), big, p.ad ? p.ad.dock : null] });
        F.breathe(big, 0.8, 1.1, 1.2);
        return p;
    }
    api.open = open;
    api.clock = clock;

    if (B.hooks) B.hooks.addHeart = function (host, showOut, layer) { return open(host, showOut, layer); };
    return api;
})();
