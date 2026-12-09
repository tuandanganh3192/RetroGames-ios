// FILE: src/jsGames/BattleMatch/BMPopups.js
/**
 * BMPopups — hạ tầng popup + sự kiện dùng chung của sảnh Battle Match (StartScene gốc của Battle Match 3), dựng từ prefab
 * gốc (BMLayoutData) theo mã gốc decompiled/_global:
 *   on(id, fn, owner) / off(id, fn) / offOwner(owner) / trigger(id, data)
 *                         GameEventCenter (Subscribe 0x33B4A0, Trigger 0x33B954: gọi từ người đăng ký SAU CÙNG về đầu).
 *                         EV = GameEventType (ENUMS). owner = ai giữ đăng ký (sảnh, popup) để gỡ một lượt khi rời màn.
 *   open(host, key, o)    PopupBase: BMLayout.Popup (EssentialInit / ClosePopup đã có ở BMLayout) + host.pushPopup (đếm
 *                         popup, sự kiện 2 / 3, ChangeTabView 1001 đóng popup)
 *   whenClosed(p, fn)     nối việc lúc popup đóng mà không đè onClose của host
 *   dialog(host, o)       DialogFragmentPopup: cậu bé 3 nét mặt + lời nhắn + 1 hoặc 2 nút
 *   blackCover(host, z)   UIPrefab/BlackCover (BlackCoverManger): lớp phủ chờ video, quá giờ báo "Service unavailable"
 *   loadingCover(host, z) UIPrefab/LoadingCover (ClearEntityWorldCmd): ảnh màn chờ phủ lên màn đang có
 *   collect(host, o)      CollectEffect: "+N icon" + các bản sao phần thưởng toả ra rồi bay về thanh trên
 *   item(node, id)        UniversalItem.Init(UniversalItemData(item, id)): ô item của CollectEffect
 *   xpInfo(host, layer)   ExpBar.OnExpBarClicked / SignalManager.OpenXpLevelInfoPopup: XpLevelInfoPopup (đủ EXP thì
 *                         XpLevelupPopup qua hooks.xpLevelup trước)
 *   addHeart(host, showOut, layer)  AddHeartPopup qua hooks.addHeart (HeartBar.OnAddHeartClicked: tầng 2, không dòng hết tim)
 *   hooks                 {addHeart(host, showOut, layer), xpLevelup(host, cb, layer)}: file khác (tab Home...) gắn vào
 *                         lúc nạp; chưa gắn thì chỉ ghi log.
 * host = sảnh (BMLobby): stage, input, hy, hx, topZ, popups, pushPopup, barPos(kind).
 */
var BMPopups = (function () {
    var L = BMLayout;
    // GameEventType (ENUMS: TypeDefIndex 5208)
    var EV = {
        CHANGE_TEAM: 1, OPEN_POPUP: 2, CLOSE_POPUP: 3, SWIPE_START: 4, SWIPE_END: 5, GEM: 6, UPDATE_SHOP: 7,
        UNLOCK_AREA: 8, GOLD: 12, EXP: 13, HEART: 14, UPDATE_PARK: 15, ITEM: 21, KEY: 22, REMOVE_ADS: 23,
        CHANGE_TAB: 1001, BACK: 1002, START_FOCUS: 3001, FOCUSED: 3002, PURCHASE: 4001, TEAM_INFO: 5001
    };
    // ItemTextEnum: Gem 0, Exp 19, Gold 20, Heart 21, None 36
    var GEM = 0, EXP = 19, GOLD = 20, NONE = 36;
    /**
     * GameTools.itemToText (.cctor 0x34D9B0): chữ TMP của từng ItemTextEnum. 33-35 (item trận) không có trong bảng gốc
     * (CollectEffect với loại đó ném KeyNotFound — không chỗ nào gọi vậy); None (36) = chuỗi rỗng.
     */
    var ITEM_TEXT = {
        0: '<sprite=0>', 1: '<sprite=8>', 2: '<sprite=18>', 3: '<sprite=10>', 4: '<sprite=7>', 5: '<sprite=17>',
        6: '<sprite=18>', 7: '<sprite=20>', 8: '<sprite=3>', 9: '<sprite=14>', 10: '<sprite=16>', 11: '<sprite=13>',
        12: '<sprite=11>', 13: '<sprite=15>', 14: '<sprite=29>', 15: '<sprite=12>', 16: '<sprite=6>', 17: '<sprite=28>',
        18: '<sprite=26>', 19: '<sprite=27>', 20: '<sprite=22>', 21: '<sprite=2>', 22: '<sprite=24>', 23: '<sprite=31>',
        24: '<sprite=21>', 25: '<sprite=1>', 26: '<sprite=25>', 27: '<sprite=30>', 28: '<sprite=23>', 29: '<sprite=19>',
        31: '<sprite=4>', 32: '<sprite=5>'
    };
    /**
     * GameTools.itemToSpriteName (.cctor 0x34D9B0): tên sprite (OfficialBackgroundCollection, bộ của itemSprite trong
     * UniversalItem) theo ItemTextEnum. Ads (18) gốc ghi "<sprite=21>" — không phải tên sprite, SetSprite báo lỗi và giữ
     * hình cũ: bỏ khỏi bảng (item() giữ hình đang có, y như vậy).
     */
    var ITEM_SPRITE = {
        0: 'GEM', 1: 'STONEFIR', 2: 'STONEWAT', 3: 'STONEELE', 4: 'STONEGRA', 5: 'STONEFLY', 6: 'STONELIG', 7: 'STONEGRO',
        8: 'STONEDAR', 9: 'item_up_fire2', 10: 'item_up_water2', 11: 'item_up_electric2', 12: 'item_up_grass2',
        13: 'item_up_fly2', 14: 'item_up_light2', 15: 'item_up_ground2', 16: 'item_up_dark2', 17: 'KEY', 19: 'EXP',
        20: 'GOLD', 21: 'HEART', 22: 'ITEMFIR', 23: 'ITEMWAT', 24: 'ITEMELE', 25: 'ITEMGRA', 26: 'ITEMFLY', 27: 'ITEMLIG',
        28: 'ITEMGRO', 29: 'ITEMDAR', 30: 'LOCK'
    };
    var hooks = { addHeart: null, xpLevelup: null };

    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }   // ease mặc định DOTween (OutQuad)

    // ------------------------------------------------------------------ GameEventCenter
    var subs = {};
    function on(id, fn, owner) {
        (subs[id] || (subs[id] = [])).push({ fn: fn, owner: owner === undefined ? null : owner });
        return fn;
    }
    function off(id, fn) {
        var l = subs[id];
        if (!l) return;
        for (var i = l.length - 1; i >= 0; i--) if (l[i].fn === fn) l.splice(i, 1);
    }
    /** Unsubscribe(subscriberId): gỡ mọi đăng ký của owner (sảnh rời màn, popup đóng). */
    function offOwner(owner) {
        for (var id in subs) {
            var l = subs[id];
            for (var i = l.length - 1; i >= 0; i--) if (l[i].owner === owner) l.splice(i, 1);
        }
    }
    /** Trigger 0x33B954: index = Count; while (--index >= 0) list[index].Invoke(data) — người tự gỡ giữa chừng không làm sót ai. */
    function trigger(id, data) {
        var l = subs[id];
        if (!l) return;
        for (var i = l.length - 1; i >= 0; i--) {
            if (i >= l.length) continue;
            l[i].fn(data);
        }
    }
    function reset() { subs = {}; }
    function count(id) { return subs[id] ? subs[id].length : 0; }

    // ------------------------------------------------------------------ PopupBase
    /** Popup prefab key (o như BMLayout.Popup: layer, effect, z, show, hide, spawn), đẩy vào host (đếm, 1001, sự kiện 2 / 3). */
    function open(host, key, o) {
        var p = new L.Popup(host, key, o || {});
        return host.pushPopup ? host.pushPopup(p) : p;
    }
    /** Nối việc lúc popup đóng (giữ onClose sẵn có: host.pushPopup đã bọc một lớp sổ sách, chạy trước fn). */
    function whenClosed(p, fn) {
        var prev = p.onClose;
        p.onClose = function () { if (prev) prev(); fn(); };
        return p;
    }
    /**
     * Gỡ listener gắn vào node popup lúc đóng: popup đóng tức thì (fx false) gỡ cây node TRƯỚC onClose, node chết kéo listener
     * chết theo (ngoài lúc đang phát sự kiện) -> removeListener ném "Invalid Native Object" giữa chừng whenClosed.
     */
    function unlisten(lis) {
        if (!lis || (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(lis))) return;
        cc.eventManager.removeListener(lis);
    }
    /** Đổi sprite của node bố cục (giữ ss gốc), như tk2dBaseSprite.SetSprite: màu tk2d của node giữ nguyên. */
    function setSprite(node, name, ss) {
        if (!node) return null;
        var d = node._def || {};
        if (node._vis) node._vis.removeFromParent(true);
        var s = BMArt.sprite(name, ss || d.ss);
        if (d.col) BMArt.tint(s, d.col);
        node.addChild(s, 0);
        node._vis = s;
        L.restamp(s);
        return s;
    }

    // ------------------------------------------------------------------ DialogFragmentPopup
    var FACES = ['Graceful', 'Telling', 'Offer'];       // CharacterFaceMood 0 / 1 / 2 = characterFace[]
    /**
     * DialogFragmentPopupManager.Init 0x326E00 (EssentialInit có hiệu ứng). o = {text, ok, cancel (bỏ trống = một nút),
     * onOk (confirmMethod), onCancel (closeMethod), mood (CharacterFaceMood, mặc định 1 Telling như DialogFragmentPopupData),
     * layer (popupUILayer), back: 'ok' = phím back như nút ok}. Không có titleText trong prefab (title bỏ qua như gốc).
     * Một nút (cancelText null): confirmBtn giữa; hai nút: ok (phải) + cancel (trái). Gốc btn_small_blue / green / gray x1,7 gần
     * vuông 165 x 131; fb0911 việc 20 (4): viên thuốc cg_green 300 x 104 (1 nút) / cg_yellow huỷ + cg_green ok 226 x 86 (2 nút),
     * chữ Lilita trắng viền tối giữa mặt nút — bm_layout.py RESKIN_NODE / RESKIN_TXT 'dialogfragmentpopup'.
     * Callback chạy TRƯỚC ClosePopup như gốc: OnConfirmBtnClicked 0x3271A8 = confirmMethod rồi đóng; OnCancelBtnClicked
     * 0x327220 / OnBackgroundClicked 0x327298 (nền 3200 px phủ hộp thoại, chỉ trừ nút) / OnHandleChangeTabView 0x327310
     * (ChangeTabView 1001: "+" thanh gem, thanh vàng) = closeMethod rồi đóng.
     */
    function dialog(host, o) {
        var p = open(host, 'dialogfragmentpopup', { layer: o.layer });
        var two = o.cancel !== undefined && o.cancel !== null, mood = o.mood === undefined ? 1 : o.mood, f;
        p.text('dialogBg/contentText', o.text || '');
        p.show('dialogBg/confirmBtn', !two);
        p.show('dialogBg/ConfirmAndCancelBtns', two);
        if (two) {
            p.text('dialogBg/ConfirmAndCancelBtns/confirmBtn (1)/btnTextConfirm2', o.ok === undefined ? 'OK' : o.ok);
            p.text('dialogBg/ConfirmAndCancelBtns/cancerBtn/btnTextCancer2', o.cancel);
        } else {
            p.text('dialogBg/confirmBtn/btnTextStandalone', o.ok === undefined ? 'OK' : o.ok);
        }
        for (f = 0; f < FACES.length; f++) p.show('dialogBg/picFrame/face/' + FACES[f], false);
        p.show('dialogBg/picFrame/face/' + FACES[mood], true);
        var done = function (fn) {
            return function () {
                if (p.closed) return;
                if (fn) fn();
                p.close();
            };
        };
        // nền đăng ký TRƯỚC nút (bind theo thứ tự cây prefab) nên nút được ưu tiên khi chạm trùng
        p.bind({ OnConfirmBtnClicked: done(o.onOk), OnCancelBtnClicked: done(o.onCancel), OnBackgroundClicked: done(o.onCancel) });
        p.onTabChange = done(o.onCancel);
        p.onBack = done(o.back === 'ok' ? o.onOk : o.onCancel);
        dialogWow(p, two, o);
        return p;
    }
    /**
     * Reskin wow 05/11 (BM_FX): khung rơi + punch như gốc; rồi cậu bé, lời nhắn, nút bung so le, nút chính (ok; o.main
     * 'cancel' = nút huỷ — hỏi thoát: "No" ở lại) thở + vệt sáng quét. o.wow 'leave' (hỏi thoát game / bỏ trận): sao lấp
     * lánh quanh khung + quanh cậu bé cho có hồn.
     */
    function dialogWow(p, two, o) {
        var F = L.fx, bg = p.find('dialogBg'), main, rest;
        if (two) {
            var ok = p.find('dialogBg/ConfirmAndCancelBtns/confirmBtn (1)'), no = p.find('dialogBg/ConfirmAndCancelBtns/cancerBtn');
            main = o.main === 'cancel' ? no : ok;
            rest = main === ok ? no : ok;
        } else main = p.find('dialogBg/confirmBtn');
        F.popup(p, { items: [p.find('dialogBg/picFrame'), p.find('dialogBg/contentText'), rest], main: main });
        if (o.wow !== 'leave' || !bg) return;
        // khung frame_dialog_1 x1,7 = 598 x 355 px quanh tâm dialogBg; cậu bé (khung 460 x 442) ở picFrame (-402, -6)
        var pts = [[-575, 185, 46], [285, 172, 40], [300, -160, 34], [-610, -190, 30], [-95, 188, 28], [215, 330, 26]];
        for (var i = 0; i < pts.length; i++) F.twinkle(bg, pts[i][0], pts[i][1], 500, { s: pts[i][2], delay: 0.3 + i * 0.22 });
        // loé sau khung chân dung (picFrame z 200 > 150 > hình khung 0)
        F.flare(bg, -402, 0, 150, { s: 520, delay: BM_FX.LAND, op: 160 });
    }

    // ------------------------------------------------------------------ BlackCover
    /**
     * BlackCoverManger: nền #0b0b0bc0 phủ màn (BoxCollider 1920 x 2720 chặn chạm) + vòng reload xoay CFX_AutoRotate
     * (rotation z -300 độ/s, space Self = 300 độ/s theo chiều kim). countdown 5 s từ OnEnable, trừ theo khung (video che app
     * thì đứng): Update 0x2B6B80 dưới -10 (15 s) hoặc OnCoverClicked 0x2B6D7C khi countdown <= 0 -> Recycle + thoại tầng 3
     * "Service unavailable.\nPlease check your internet connection.." một nút OK (DialogFragmentPopupData mood 1).
     * Người gọi gỡ bằng close() khi video xong; hold() = video đã trả kết quả nhưng lớp phủ còn để lại — ngừng đếm giờ.
     * z = z vẽ do người gọi chọn (gốc: popupUILayerZ của tầng popup đang mở + 0,1). Không phải PopupBase (gốc không bắn
     * sự kiện 2) nhưng vẫn đẩy vào host.popups: back và vuốt đổi tab bị chặn trong lúc chờ.
     */
    function blackCover(host, z) {
        var p = new L.Popup(host, 'blackcover', { z: z, effect: false });
        if (host.pushPopup) host.pushPopup(p, { cover: true });
        var spin = p.find('Sprite'), t = 5, gone = false, held = false;
        if (spin) spin.runAction(cc.repeatForever(cc.rotateBy(1, 300)));
        function close(fail) {
            if (gone) return;
            gone = true;
            p.close(true);
            if (fail) dialog(host, { text: 'Service unavailable.\nPlease check your internet connection..', ok: 'OK', layer: 3 });
        }
        p.node.schedule(function (dt) {
            if (held || gone) return;
            t -= dt;
            if (t < -10) close(true);
        }, 0);
        p.bind({ OnCoverClicked: function () { if (!held && t <= 0) close(true); } });
        p.onBack = function () {};
        p.onTabChange = function () {};
        return { close: function () { close(false); }, hold: function () { held = true; }, popup: p };
    }

    // ------------------------------------------------------------------ LoadingCover
    /**
     * UIPrefab/LoadingCover (ClearEntityWorldCmd 0x2D1288: Spawn ở z thế giới -15 = tầng popup 2): ảnh màn chờ artwork_loading
     * + logo, BoxCollider 3200 px nuốt chạm. Không phải PopupBase (không sự kiện 2 / 3, không hiệu ứng, không nghe 1001) nhưng
     * vẫn vào host.popups như BlackCover để phím back cứng không lọt xuống sảnh. Trả {node, popup, close()}.
     */
    function loadingCover(host, z) {
        var p = new L.Popup(host, 'loadingcover', { z: z || L.layerZ(host, 2), effect: false });
        if (host.pushPopup) host.pushPopup(p, { cover: true });
        p.onBack = function () {};
        p.onTabChange = function () {};
        return { node: p.node, popup: p, close: function () { p.close(true); } };
    }

    // ------------------------------------------------------------------ UniversalItem
    /**
     * UniversalItem.Init 0x289610 với UniversalItemData(item, id) (CollectEffectData.SpawnObject 0x2D2160): tắt itemSprite,
     * monsterSprite (tokenItem) và monsterQuestCage; bật itemSprite màu trắng, sprite itemToSpriteName[id].
     */
    function item(node, id) {
        var sw = L.find(node, 'scaleWrapper'), is = L.find(sw, 'itemSprite');
        var tk = L.find(sw, 'tokenItem'), cage = L.find(sw, 'monsterQuestCage');
        if (is) is.setVisible(false);
        if (tk) tk.setVisible(false);
        if (cage) cage.setVisible(false);
        if (!is) return node;
        is.setVisible(true);
        if (ITEM_SPRITE[id]) setSprite(is, 'OfficialBackgroundCollection/' + ITEM_SPRITE[id]);
        return node;
    }

    // ------------------------------------------------------------------ CollectEffect
    /**
     * CollectEffect (Init 0x2D1BBC + CollectRoutine MoveNext 0x2D23EC), số gốc m x 100 = px:
     *   Init: gốc ở spawn (z spawn - 1); chữ addText trắng, tỉ lệ 1, ở spawn + (0, -0,2 m), "+{0} {1}" (số cộng,
     *   itemToText[loại]; None = chuỗi rỗng); matchComboEffect (LevelDesignData) nổ ở spawn; numOfSpawn bản sao phần
     *   thưởng (objSample, mặc định UIPrefab/UniversalItem ô item) ở spawn.
     *   yield null (khung kế): mỗi bản sao DOMove tới spawn + insideUnitCircle x range trong 0,25 s.
     *   +0,1 s: chữ DOPunchScale((0,2, 0,2), 0,7 s, 10, 1).
     *   +1,4 s: chữ DOMoveY(spawn.y + 1 m, 1 s) + DOFade(0,3, 1 s) (nền mờ btn_gray không mờ theo); bản sao DOMove tới đích
     *           0,5 s.
     *   +0,6 s: gỡ bản sao (DOKill + Recycle, từ cuối), gọi callback; Gem -> sự kiện 6, Gold -> 12, Exp -> 13 và EXP đủ mốc
     *           thì XpLevelupPopup tầng 3 (hooks.xpLevelup); Recycle cả hiệu ứng (chữ đang mờ dở biến luôn — OnComplete
     *           của DOFade tới sau, lúc đó đã gỡ).
     * o = {x, y: chỗ sinh (px trên host.stage); tx, ty: đích (px stage) hoặc to: 'gem' | 'gold' | 'exp' | 'heart' (host.barPos);
     *      q: số cộng; n: số bản sao; r: bán kính toả (px = range m x 100); type: ItemTextEnum; make(): dựng một bản sao
     *      (bỏ trống = UniversalItem ô item theo type); z: z vẽ của chữ (mặc định host.topZ + 2; bản sao z - 1, hạt z + 1);
     *      cb}. Trả node gốc của hiệu ứng.
     */
    function collect(host, o) {
        var st = host.stage, z = o.z !== undefined ? o.z : (host.topZ || 900) + 2, items = [], i;
        var tgt = o.to && host.barPos ? host.barPos(o.to) : { x: o.tx, y: o.ty };
        var root = L.build('collecteffect');
        root.setVisible(true);
        root.setPosition(o.x, o.y);
        st.addChild(root, z);
        var t = L.find(root, 'CollectEffectText');
        if (t) {
            t.setPosition(0, -20);
            t.setScale(1);
            if (t._txt && t._txt.setTextColor) t._txt.setTextColor('#ffffffff');
            L.setText(t, '+' + o.q + ' ' + (o.type === NONE ? '' : (ITEM_TEXT[o.type] || '')));
        }
        if (typeof BMParticle !== 'undefined') BMParticle.play('matchComboEffect', st, o.x, o.y, { z: z + 1 });
        for (i = 0; i < (o.n || 0); i++) {
            var k = o.make ? o.make() : null;
            if (!k) { k = L.build('universalitem'); k.setVisible(true); item(k, o.type); }
            k.setPosition(o.x, o.y);
            st.addChild(k, z - 1);
            items.push(k);
        }
        function spread() {
            for (var j = 0; j < items.length; j++) {
                var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (o.r || 0);
                items[j].runAction(oq(cc.moveTo(0.25, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d)));
            }
        }
        function punch() { if (t) L.punchScale(t, 0.2, 0.2, 0.7, 10, 1); }
        function fly() {
            if (t) {
                t.runAction(oq(cc.moveTo(1.0, t.getPositionX(), 100)));
                if (t._txt) t._txt.runAction(oq(cc.fadeTo(1.0, 77)));
            }
            for (var j = 0; j < items.length; j++) items[j].runAction(oq(cc.moveTo(0.5, tgt.x, tgt.y)));
        }
        function done() {
            for (var j = items.length - 1; j >= 0; j--) { items[j].stopAllActions(); items[j].removeFromParent(true); }
            items = [];
            if (o.cb) o.cb();
            if (o.type === GEM) trigger(EV.GEM);
            else if (o.type === GOLD) trigger(EV.GOLD);
            else if (o.type === EXP) {
                trigger(EV.EXP);
                if (BMProfile.targetExp() <= BMProfile.exp()) xpLevelup(host, null, 3);
            }
        }
        root.runAction(cc.sequence(cc.delayTime(0), cc.callFunc(spread), cc.delayTime(0.1), cc.callFunc(punch),
                                   cc.delayTime(1.4), cc.callFunc(fly), cc.delayTime(0.6), cc.callFunc(done), cc.removeSelf()));
        return root;
    }

    // ------------------------------------------------------------------ XP / tim
    /** XpLevelupPopup (chưa có: tab Home / người làm lên cấp gắn hooks.xpLevelup(host, cb, layer)). */
    function xpLevelup(host, cb, layer) {
        if (hooks.xpLevelup) return hooks.xpLevelup(host, cb, layer);
        cc.log('BMPopups: chua co XpLevelupPopup (hooks.xpLevelup)');
        return null;
    }
    /**
     * SignalManager.OpenXpLevelInfoPopup 0x486E04 (ExpBar.OnExpBarClicked 0x32B81C, tầng 2): EXP >= mốc thì XpLevelupPopup
     * cùng tầng, callback mở lại chính hàm này (lên liền nhiều cấp); không thì XpLevelInfoPopup.
     * XpLevelInfoPopupManager.Init 0x298FE0 (EssentialInit KHÔNG hiệu ứng: hiện / gỡ tức thì): "<size=30%>LEVEL</size>\n" +
     * cấp, "{exp}/{mốc}", "+{(int)((cấp - 1) x 5)}% ATTACK BONUS..." (MatchConstants.bonusatkpercentperlv), thanh xpBar
     * localScale (0, 1, 1) rồi DOScaleX(Clamp01(exp / mốc), 0,3 s). Layout tk2dUILayout + ScreenfitBehavior kéo theo mép màn,
     * nền BG_home FullLayoutScaler; nút X (ClosePopup).
     */
    function xpInfo(host, layer) {
        layer = layer === undefined ? 2 : layer;
        var P = BMProfile, exp = P.exp(), target = P.targetExp(), lv = P.xpLevel();
        if (target <= exp && hooks.xpLevelup) return xpLevelup(host, function () { xpInfo(host, layer); }, layer);
        var p = open(host, 'xplevelinfopopup', { layer: layer, effect: false });
        L.fitLayouts(p.node, host.hy, host.hx);
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);
        var c = p.find('Content');
        L.setText(L.find(c, 'levelBg/level text'), '<size=30%>LEVEL</size>\n' + lv);
        L.setText(L.find(c, 'xpBarContainer/xp text'), exp + '/' + target);
        L.setText(L.find(c, 'bonusAtkObj/bonusAttackText'), '+' + Math.floor((lv - 1) * BMData.mc.bonusatkpercentperlv) +
                  '% ATTACK BONUS\n<size=70%><alpha=#99>Deal bonus damage on all\nattacks in battle.');
        var bar = L.find(c, 'xpBarContainer/xpBar');
        if (bar) {
            var sy = bar.getScaleY(), f = target > 0 ? Math.max(0, Math.min(1, exp / target)) : 0;
            bar.setScaleX(0);
            bar.runAction(oq(cc.scaleTo(0.3, f, sy)));
        }
        p.bind({ ClosePopup: function () { p.close(); } });
        p.onBack = function () { p.close(); };
        // wow 05/11 (popup mở tức thì như gốc): huy hiệu cấp bung + loé, số EXP chạy cùng thanh (0,3 s), các cụm bung so le
        var F = L.fx;
        F.head(L.find(c, 'levelBg'), 0.02, { dy: 40 });
        F.count(L.find(c, 'xpBarContainer/xp text'), 0, exp, { dur: 0.3, fmt: function (v) { return v + '/' + target; } });
        F.popup(p, { t0: 0.12, items: [L.find(c, 'note text'), L.find(c, 'bonusAtkObj'), L.find(c, 'next level reward')] });
        return p;
    }
    /** HeartBar.OnAddHeartClicked 0x3D2694: AddHeartPopupData(showOutOfHeartText false, tầng 2), có hiệu ứng mở. */
    function addHeart(host, showOut, layer) {
        if (hooks.addHeart) return hooks.addHeart(host, !!showOut, layer === undefined ? 2 : layer);
        cc.log('BMPopups: chua co AddHeartPopup (hooks.addHeart)');
        return null;
    }

    return {
        EV: EV, ITEM_TEXT: ITEM_TEXT, ITEM_SPRITE: ITEM_SPRITE, FACES: FACES, hooks: hooks,
        on: on, off: off, offOwner: offOwner, trigger: trigger, reset: reset, count: count,
        open: open, whenClosed: whenClosed, unlisten: unlisten, setSprite: setSprite, dialog: dialog, blackCover: blackCover, loadingCover: loadingCover,
        item: item, collect: collect, xpInfo: xpInfo, xpLevelup: xpLevelup, addHeart: addHeart
    };
})();
