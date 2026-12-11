// FILE: src/jsGames/BattleMatch/BMMonsterPopups.js
/**
 * BMMonsterPopups — các popup quái của Battle Match (bản sao Battle Match 3) mở từ tab TEAM, dựng từ prefab gốc
 * (BMLayoutData 'monsterinfopopup', 'leveluppopup', 'evolvepopup', 'unlockmonsterpopup', 'switchmemberpopup') theo mã gốc
 * decompiled/_global:
 *   info(host, id, o)          MonsterInfoPopupManager: InitMonsterInfoPopup 0x2DD770 (EssentialInit CÓ hiệu ứng + cả popup
 *                              trượt từ trên 1,1 màn xuống trong 0,2 s), SetupData 0x2DDE00, SetTokenText 0x2DEFC8,
 *                              OnEnhanceBtnClicked 0x2DF238, OnUnlockBtnClicked 0x2DF39C (+ AnonStorey0.m__0 0x2E0340),
 *                              OnLevelupBtnClicked 0x2DF968 (+ AnonStorey1.m__0 0x2E0174), OpenLevelupPopup 0x2DFF44,
 *                              OnUseButtonClicked 0x2E005C, OnCloseBtnClicked 0x2E0164; ElementInfoManager Init(EleType)
 *                              0x32858C, SetElement 0x3282C0, SetDetailBox 0x3285B8, OnClickFirstElement 0x328AB4,
 *                              OnClickCloseDetail 0x328AC4. o = {layer} (MonsterInfoPopupData.layerZPriority, mặc định 0).
 *   levelUp(host, id, o)       OpenLevelUpPopupCmd.Execute 0x2E9D9C (trừ vàng / token / đá NGAY lúc mở) + LevelupPopupManager
 *                              Init 0x37002C, ShowNextStats (MoveNext 0x3716AC), OnContinueBtnClicked 0x371524;
 *                              StatsUpgradeManager Init 0x4202C0, ShowNewValue 0x420460. o = {enhance, layer (mặc định 2)}.
 *   evolve(host, id, o)        EvolvePopupManager: Init 0x3298E4, HaveEnoughStones 0x32AFA8, OnCloseBtnClicked 0x32B124,
 *                              OnEnhanceBtnClicked 0x32B22C. o = {layer (mặc định 2)}.
 *   unlock(host, id, o)        SignalManager.OpenUnlockMonsterPopup 0x48703C -> UnlockMonsterPopupManager: Init 0x290858,
 *                              UnlockSequence (MoveNext 0x2918DC), OnContinueBtnClicked 0x2917B8. o = {layer (mặc định 2)}.
 *   switchMember(host, id, o)  OpenSwitchMemberPopupCmd.Execute 0x2EA58C (SwitchMemberDataPackage .ctor 0x4215AC,
 *                              GetCandidateId 0x4215E4) -> SwitchMemberManager: InitObjectPosition 0x422048,
 *                              InitSwitchMemberPopup 0x422750, OnBackgroundClicked 0x42301C, TurnOffPopup 0x423024 +
 *                              TurnOffPopupTimer (MoveNext 0x423614), OnClickTeamMemberToSwap 0x421E08;
 *                              SwitchMemberDragItem: Init 0x4216CC, MoveBackToReturnPos 0x42192C (+ m__0 0x421FF0),
 *                              OnBeginDrag 0x421A68, OnEndDragFailed 0x421C18, OnIconClicked 0x421CF8; SwitchMemberSlot:
 *                              Init 0x422F90, OnDrop 0x4237CC; tk2dUIDragItem_Custom: ButtonDown 0xD706AC, Update 0xD6F8C8
 *                              (vùng chết DragDeadZone 0,15 m), ButtonRelease 0xD70940, TriggerFailedDropEvent 0xD70DB0.
 *                              id = quái ứng viên (đã trong đội = chỉ đổi chỗ); o = {layer (mặc định 1)}.
 *   goldWithGem(host, layer, short, accept)  SignalManager.OpenDialogReplaceGoldWithGem 0x4872EC (+ m__0 0x487690).
 *   outOfGem(host, layer)      OpenOutOfGemPopupCmd: thoại dùng chung BMShopPopups.outOfGem (chưa nạp thì chỉ ghi log).
 *   icon                       PkmIconManager (ô quái dùng chung: tab TEAM, SwitchMember): parts(node), off(k) =
 *                              TurnOffAllComponent 0x2DA270, mon(k, id) = TurnOnPokemonIcon 0x2DA36C, level(k, id) =
 *                              TurnOnLevel 0x2DA404 + SetTierLevel 0x2FEC5C, candy(k) = TurnOnCandy 0x2DA604 / UpdateCandy
 *                              0x2DC0C8, upgradeNoti(k, on) = TurnOnUpgradeNoti 0x2FEAE8, init(node, id) = off + (id > 0:
 *                              mon + level + candy) như SwitchMemberDragItem.Init / TeamSlotManager.SetMonsterData.
 *   stats(id, lv, star)        DatabaseCenter.GetMatchMonsterStats (BMRules.memberStats, cấp người chơi hiện tại).
 *   power(id, lv, star)        GameTools.GetMonsterPower 0x34921C: RoundToInt((atk + atk + reco + reco + hp x 0,7) x 0,5).
 *   hooks.opened(kind, p)      tutorial (Tut35 / Tut4 / Tut5_1 làm sau) gắn vào: gọi sau khi popup dựng xong, kind = 'info' |
 *                              'levelUp' | 'evolve' | 'unlock' | 'switch'.
 * Mỗi popup trả BMLayout.Popup kèm p.id (SwitchMember: id ứng viên, -1 = chỉ đổi chỗ), p.n (node), p.press.* (hàm bấm gốc)
 * để tutorial / test gọi thẳng.
 * Nạp SAU BMParks.js (BMParks.util: tô màu tk2d, StarListManager, toạ độ stage, hiệu ứng, tiếng) và BMPopups; BMEconomy /
 * BMProfile / BMRules / BMShopPopups đọc lúc gọi.
 *
 * Lỗi bản gốc đã SỬA (đánh số chung với BMTeamTab):
 *   1. (BMTeamTab) Encyclopedia mở lại tô màu thẻ theo id - 1.
 *   2. UnlockMonsterPopup: thiếu token mà trả phần thiếu bằng gem thì chữ token của cảnh summon hiện số âm ("{có - cần}/{cần}",
 *      vd "<size=120%>-3</size>/5"): kẹp về 0.
 *   3. SwitchMember: chạm một quái trong đội lúc đang thêm quái mới (OnIconClicked 0x421CF8, OnClickTeamMemberToSwap) đổi chỗ
 *      với dragItems[4] — ô đội THỨ 5 (ứng viên là dragItems[5], NewMonsterIcon (5)): quái chạm bay ra chỗ ô 5, ô 5 thế chỗ,
 *      ứng viên không vào đội. Sửa: đổi với quái ứng viên như thả kéo (SwitchMemberSlot.OnDrop).
 *   4. MonsterInfo gọi ElementInfoManager.Init(EleType) — hàm này chỉ tô ô hệ, KHÔNG ghi firstEle (mặc định 0) nên bấm ô hệ
 *      luôn mở bảng khắc chế của NORMAL: sửa mở theo hệ đang hiện.
 *   5. SwitchMember: OnIconClicked chỉ nhận quái có cờ ExtraMonsterInfo.isInTeam — cờ chỉ ghi lúc ô đội tự điền / SwitchMember
 *      lưu đội; quái vừa summon tự vào đội (UnlockMonsterPopup) không có cờ nên chạm không đổi được: xét theo đội đang lưu.
 *   6. LevelUp: vàng thiếu được AddGold tự trừ gem nhưng không bắn sự kiện 6, thanh gem đứng số cũ: bắn 6 khi số gem đổi.
 * Giữ y gốc: ô quái báo "LEVEL UP" (và viền sáng) khi token >= tokenreqperlv 3 bất kể sao (lên cấp cần 3 x sao) và cả lúc
 * cấp đã tối đa; MonsterInfo token "0" khi cấp = cấp tối đa; chữ chi tiết hệ giữ dấu ", " cuối mỗi dòng; thả quái vào đúng ô
 * của nó thì icon nằm lại chỗ thả (OnDrop thoát sớm, không gọi kéo hỏng); thả hỏng thì icon nhảy về chỗ LÚC MỞ popup rồi mới
 * trượt 0,1 s về chỗ hiện tại; nút tab Encyclopedia trong SwitchMember (OnWikiTabClicked) không có hàm ở popup này nên không
 * làm gì; chạm khung ô đội đang có quái (BoxCollider của ô thả, không nút) không làm gì, chạm ô trống (collider tắt) lọt xuống
 * nền = RESUME; đội đổi chỗ bằng kéo chỉ lưu khi đóng (nền / RESUME).
 */
var BMMonsterPopups = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV, U = BMParks.util;
    var WHITE = U.WHITE;
    // GameTools.elementText (.cctor 0x34D9B0) theo MatchMonsterData.ELETYPE
    var ELEMENT_TEXT = ['NORMAL', 'FIRE', 'WATER', 'ELECTRIC', 'GRASS', 'FLY', 'LIGHT', 'GROUND', 'DARK'];
    /**
     * GameTools.ToHexColor(elementBgColor[e], false) 0x34BA58: "#RRGGBB", mỗi kênh (int)(kênh x 255f) — cắt nên có kênh lệch 1
     * so với BMData.design.eleBg (làm tròn): #FF8300 / #ff8400. Màu số level / power / chỉ số mới theo hệ.
     */
    var HEX_ELE = ['#A6A6A6', '#FF8300', '#3D85C6', '#FFC000', '#3E9700', '#BAA9DA', '#FAFFA5', '#814A1D', '#9B0097', '#FFFFFF'];
    var HEX_GOLD = '#FCD43F', HEX_RED = '#DD2000';          // ToHexColor(goldColor / redHPColor): giá nút LEVEL UP
    // fb0911 việc 17 (nút LEVEL UP vẽ lại, mockup gen/fb0911b/m_info): giá chữ TRẮNG viền tối như nhãn; thiếu vàng = đỏ SÁNG
    // (đỏ gốc #DD2000 chìm trên mặt xanh viền xanh đậm), không xám nút
    HEX_GOLD = '#FFFFFF';
    HEX_RED = '#FF5C48';
    var TOKEN_OK = '#00A300FF', TOKEN_SHORT = '#DD2000FF';    // LevelDesignData.greenHexColor / redHexColor (chuỗi gốc)
    var STONE_OK = '#00FF00', STONE_SHORT = '#FF0000';        // ToHexColor(Color.green / Color.red): đá của EvolvePopup
    /** GameTools.tierInfoDictionary[tier].radiusByTier (m): D, C, B, A, A+, S, S+ (GetMonsterRadiusByTier). */
    var TIER_RADIUS = [0.95, 1.05, 1.45, 1.7, 1.7, 1.7, 1.7];
    // thẻ VUÔNG bo góc màn Team (anh 06/11, Codex sqcards -> team_hex1..9 = lửa nước điện cỏ bay sáng đất tối thường): tâm
    // huy hiệu cấp vẽ sẵn trên từng thẻ (cục bộ thẻ, đo bằng cut_fb0611.py) -> chữ "Lv.N" (TierBg) đặt đúng tâm huy hiệu
    var TIER_AT = [[61, 112], [56, 113], [56, 114], [65, 107], [53, 108], [55, 109], [64, 105], [57, 106], [55, 106]];
    /** groundCircle.position = monster.position - (0, bán kính x k, -1): MonsterInfo 1, LevelUp 1,2, Evolve 1,15, Unlock 1. */
    var GROUND_K = { info: 1, levelUp: 1.2, evolve: 1.15, unlock: 1 };
    var UP_BOB = [10, 0.9];         // fb0911: huy hiệu "lên cấp được" nhún 10 px, chu kỳ 0,9 s
    // fb0911 3d (màn LÊN CẤP wow): quầng tia xoay 1 vòng / RAY_T s, lấp lánh quanh quái, cấp cũ -> mới sau LV_T s
    var RAY_T = 12, LV_T = 0.45, SPARKS = [[-250, 120], [235, 170], [-200, -120], [260, -60], [-40, 300], [120, -190]];
    /** StarListManager.disBtwStar (m x 100) của từng prefab. */
    var STAR_GAP = { icon: 30, info: 75, levelUp: 90, evolve: 90, unlock: 90 };
    var STATS_DIS = 250;            // LevelupPopupManager / EvolvePopupManager .ctor: statsDis 2,5 m
    var HIGHLIGHT_A = 0.3;          // monsterHighlight / highlight: màu hệ, alpha x 0,3
    var UNLOCK_TOKENS = 6;          // UnlockMonsterPopupManager.Init: 6 bản sao tokenSprite bay vào quái
    var DEAD_ZONE = 15;             // tk2dUIDragItem_Custom.DragDeadZone 0,15 m (prefab SwitchMemberPopup)
    var MOVE_DUR = 0.3;             // SwitchMemberSlot.iconMoveDuration / OnIconClicked: MoveBackToReturnPos(0,3)
    var FAIL_DUR = 0.1;             // OnEndDragFailed: MoveBackToReturnPos(0,1)
    var CLOSE_DELAY = 0.5;          // OnDrop: TurnOffPopupTimer(iconMoveDuration + 0,2)
    var RAISE_Z = 2000;             // icon đang kéo (z -2 m) nằm trên mọi icon / khung khác của popup
    var MOVE_TAG = 7391;            // tag action DOMove về returnPos (kéo lại giữa chừng thì dừng nó)
    var FX_FLASH = 'matchBlockFlashEffect';   // StatsUpgradeManager.ShowNewValue: EffectPrefab/matchBlockFlashEffect
    var MSG = {
        TOKENS: 'Not enough TOKENS! Replace with gems?',
        COLLECT: 'Collect TOKENS in battles or chests to summon!',
        STONE: 'Not enough Enhance Stone! Get them from Ranches to enhance your monster.',
        MAXED_ENH: 'LEVEL MAXED\n<size=70%>Enhance this monster in order to level up',
        MAXED: 'LEVEL MAXED'
    };
    var COLORS = BMData.design.colors;
    var hooks = { opened: null };

    // ------------------------------------------------------------------ tiện ích
    function textColor(node, c) { if (node && node._txt && node._txt.setTextColor) node._txt.setTextColor(c); }
    /** Cùng rgb, alpha x k ('#rrggbbaa'). */
    function alpha(c, k) {
        var a = Math.round(U.rgba(c)[3] * k);
        return c.substr(0, 7) + (a < 16 ? '0' : '') + a.toString(16);
    }
    function eleOf(id) { var m = BMData.match[id]; return m ? m.ele : 0; }
    /** Vòng đất tô màu hệ; reskin (def 'nocol': đế tròn kit_info fb0911) giữ màu ảnh. */
    function groundCol(g, c) { if (g && !(g._def && g._def.nocol)) U.color(g, c); }
    function eleBg(e) { return BMData.design.eleBg[e] || WHITE; }
    function radius(id) { var m = BMData.monsters[id]; return TIER_RADIUS[m ? m.tier : 0] || TIER_RADIUS[0]; }
    /** DatabaseCenter.IsAbleToEvolve: có dạng tiến hoá (evoid) và dạng đó đang bật. */
    function evolvable(id) {
        var m = BMData.monsters[id], to = m ? BMData.monsters[m.evoid] : null;
        return !!m && m.evoid > 0 && !!to && to.on === true;
    }
    function stats(id, lv, star) {
        var P = BMProfile;
        return BMRules.memberStats(id, lv === undefined ? P.level(id) : lv, star === undefined ? P.star(id) : star, P.xpLevel());
    }
    function powerOf(s) {
        var R = BMRules, F = R.F;
        return R.roundUnity(F(F(F(F(F(F(s.atk) + F(s.atk)) + F(s.reco)) + F(s.reco)) + F(F(s.hp) * F(0.7))) * F(0.5)));
    }
    function power(id, lv, star) { return powerOf(stats(id, lv, star)); }
    function sound(name) { U.sound(name); }
    function trig(id, d) { B.trigger(id, d); }
    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }
    function iq(a) { return cc.easeQuadraticActionIn ? a.easing(cc.easeQuadraticActionIn()) : a; }
    /** groundCircle đặt dưới gốc quái (x, y: gốc quái trong toạ độ cha của groundCircle), lệch bán kính tier x k m thế giới. */
    function placeGround(host, gc, x, y, id, k) {
        if (!gc) return;
        gc.setPosition(x, y - radius(id) * k * 100 / U.scaleY(gc.getParent(), host.stage));
    }
    /** ElementInfoManager.SetElement 0x3282C0: hệ 10 (None) tắt ô; còn lại nền elementBgColor, chữ elementTextColor + tên hệ. */
    function setElement(bg, text, e) {
        if (!bg) return;
        if (e === 10) { bg.setVisible(false); return; }
        bg.setVisible(true);
        U.color(bg, eleBg(e));
        textColor(text, BMData.design.eleText[e]);
        L.setText(text, ELEMENT_TEXT[e]);
    }
    /** Các dòng StatsUpgradeManager: mẫu + bản sao cùng cha (cha giữ thứ tự cây như Instantiate). */
    function statLines(sample, n) {
        var list = sample ? [sample] : [];
        while (sample && list.length < n) {
            var k = L.build(sample._def, {});
            sample.getParent().addChild(k, L.zOrder(sample._def));
            L.restamp(k);
            list.push(k);
        }
        return list;
    }
    /** StatsUpgradeManager.Init 0x4202C0: tiêu đề, số cũ, "<color={hex}>{mới}", bật / tắt số mới. */
    function statInit(line, title, oldV, newV, show, hex) {
        L.setText(L.find(line, 'titleText'), title);
        L.setText(L.find(line, 'oldValue'), String(oldV));
        var nv = L.find(line, 'new value');
        L.setText(nv, '<color=' + hex + '>' + newV);
        if (nv) nv.setVisible(show);
        // fb0911 3d: mũi tên LÊN xanh (reskin 'up', thay chữ V chỉ xuống trông như GIẢM) hiện cùng số mới
        var v = L.find(line, 'v');
        if (v && v._def && v._def.up) v.setVisible(show);
    }
    /**
     * StatsUpgradeManager.ShowNewValue(isShown, showWithEffect) 0x420460: bật số mới, tỉ lệ 1; có hiệu ứng thì
     * matchBlockFlashEffect ở chỗ số mới, DOPunchScale((0,2, 0,2), 0,3 s, 10, 1), sfx_catch.
     */
    function statShow(host, p, line, fx) {
        var nv = L.find(line, 'new value');
        if (!nv) return;
        nv.setVisible(true);
        nv.setScale(1);
        var v = L.find(line, 'v');
        if (v && v._def && v._def.up) { v.setVisible(true); if (fx) L.fx.pop(v, 0.06); }
        if (!fx) return;
        if (typeof BMParticle !== 'undefined') {
            var q = U.stagePos(host, nv);
            BMParticle.play(FX_FLASH, host.stage, q.x, q.y, { z: p.z + 1 });
        }
        L.punchScale(nv, 0.2, 0.2, 0.3, 10, 1);
        sound('sfx_catch');
    }
    function opened(kind, p) { if (hooks.opened) hooks.opened(kind, p); return p; }

    // ------------------------------------------------------------------ PkmIconManager
    var icon = {
        /** Các ô con theo trường PkmIconManager (pokemon, candyBar, upgradeIcon, tierLevelBg / Text, starList, powerText...). */
        parts: function (node) {
            if (!node) return null;
            if (node._pk) return node._pk;
            var sw = L.find(node, 'scaleWrapper') || node, f = function (s) { return L.find(sw, s); };
            var st = f('StarListManager') || f('StarListManager (1)');
            // fb0911 việc 9 + 10 (anh 09/11 "đủ mảnh, hiệu ứng nhấp nháy ở ô thú trông như lỗi", "phía sau mỗi ô có mảnh thừa"):
            // viền sáng upgradeGlowEffect (thẻ x1,1 mờ 84 % + FlashingEffect 0,3 s = khung đôi chớp tắt) thay bằng huy hiệu
            // mũi tên LÊN xanh lá nhún nhịp ở góc dưới trái thẻ (node lvUp, reskin) — mọi lối bật / tắt viền sáng dùng nó
            var up = f('lvUp');
            if (up && !up._bob) { up._bob = 1; L.fx.bob(up, 0, UP_BOB[0], UP_BOB[1]); }
            node._pk = {
                node: node, id: -1, mon: f('monster'), bar: f('candyBarProgress'), barBg: f('candyBarGrayBg'),
                glow: up || f('upgradeGlowEffect'), tierBg: f('TierBg'), tier: f('TierBg/tierText'),
                power: f('powerText') || f('powerText (1)'), noti: f('notiText'), newNoti: f('newNotiWrapper') || f('newNoti'),
                stars: st ? new U.StarList(st, STAR_GAP.icon) : null, count: f('countText'), x: f('xBtn')
            };
            return node._pk;
        },
        /** TurnOffAllComponent 0x2DA270. */
        off: function (k) {
            k.id = -1;
            if (k.mon) k.mon.setVisible(false);
            if (!k.tierBg) return;
            k.tierBg.setVisible(false);
            if (k.newNoti) k.newNoti.setVisible(false);
            icon.upgradeNoti(k, false);
            if (k.bar) k.bar.setVisible(false);
            if (k.count) k.count.setVisible(false);
            if (k.x) k.x.setVisible(false);
        },
        /** TurnOnPokemonIcon 0x2DA36C: hình quái theo id. */
        mon: function (k, id) {
            k.id = id;
            if (!k.mon) return;
            k.mon.setVisible(true);
            var s = U.sprite(k.mon, U.mon(id)), d = k.mon._def;
            // reskin thẻ bát giác (def 'fit'): tâm phần hình thật vào giữa thẻ, cạnh lớn nhất = fit x hệ số bậc tiến hoá
            // (anh 03/11: quái lệch ô, Budlemon to hơn Flowermon)
            if (s && d && d.fit) BMArt.monPlace(s, U.mon(id), d.fit * BMRules.monScale(id), 0.5);
        },
        /** TurnOnUpgradeNoti 0x2FEAE8: viền sáng (upgradeIcon) + notiText nếu ô có. */
        upgradeNoti: function (k, on) {
            if (!k.glow) return;
            k.glow.setVisible(on);
            if (k.noti) k.noti.setVisible(on);
        },
        /**
         * TurnOnLevel 0x2DA404 -> SetTierLevel 0x2FEC5C: TierBg bật màu hệ, "lv\n<size=150%>{cấp}", vòng candyBar 100% màu hệ,
         * sao Init(sao, sao tối đa), "Power <size=150%><color={hex hệ}>{power}" (ô có powerText); rồi viền sáng = tiến hoá được
         * và cấp >= evolv (mọi lối gọi đều TurnOnCandy / UpdateCandy ngay sau, ghi đè).
         */
        level: function (k, id) {
            var P = BMProfile, e = eleOf(id), c = eleBg(e), lv = P.level(id), m = BMData.monsters[id];
            var hx = k.barBg && k.barBg._def && k.barBg._def.hx;
            if (k.tierBg) { k.tierBg.setVisible(true); U.color(k.tierBg, c); }
            // reskin (thẻ vuông màn Team): thân thẻ theo hệ, huy hiệu cấp vẽ sẵn trên thẻ -> "Lv.N" một dòng giữa huy hiệu
            if (hx) {
                var hi = e >= 1 && e <= 9 ? e : 9, fr = 'OfficialSpriteCollection2/team_hex' + hi;
                if (k.barBg._spr !== fr) U.sprite(k.barBg, fr);
                if (k.tierBg) k.tierBg.setPosition(TIER_AT[hi - 1][0], TIER_AT[hi - 1][1]);
                if (k.x) k.x.setVisible(true);
            }
            L.setText(k.tier, hx ? 'Lv.' + lv : 'lv\n<size=150%>' + lv);
            if (k.bar) {
                k.bar.setVisible(true);
                if (k.bar._vis && k.bar._vis.setPercentage) k.bar._vis.setPercentage(100);
                U.color(k.bar, c);
            }
            if (k.stars) k.stars.init3(P.star(id), BMRules.maxStar(id), false);
            // gốc "Power <size=150%><color={hex hệ}>{power}"; việc 20 (6): số TRẮNG viền tối — màu hệ trùng màu thẻ team_hex
            // (xanh lá trên thẻ cỏ, cam trên thẻ lửa) không đọc được
            if (k.power) L.setText(k.power, 'Power <size=150%>' + power(id));
            icon.upgradeNoti(k, evolvable(id) && !!m && m.evolv <= lv);
        },
        /**
         * UpdateCandy 0x2DC0C8: đã bắt -> "LEVEL UP", bật khi token >= tokenreqperlv; chưa -> "SUMMON", bật khi token >= số
         * cần để summon. Chữ đặt vào notiText (nếu có); viền sáng + notiText bật theo đó.
         */
        candy: function (k) {
            var P = BMProfile, id = k.id, tok = P.tokens(id), en, txt;
            var need = P.isCaught(id) ? BMData.mc.tokenreqperlv : BMEconomy.unlockTokens(id);
            // reskin: số token "đang có/cần" góc dưới phải thẻ (mockup màn Team)
            if (k.count) { k.count.setVisible(true); L.setText(k.count, tok + '/' + need); }
            if (P.isCaught(id)) { en = BMData.mc.tokenreqperlv <= tok; txt = 'LEVEL UP'; }
            else { en = BMEconomy.unlockTokens(id) <= tok; txt = 'SUMMON'; }
            if (k.noti) L.setText(k.noti, txt);
            if (!k.glow) return;
            k.glow.setVisible(en);
            if (k.noti) k.noti.setVisible(en);
        },
        init: function (node, id) {
            var k = icon.parts(node);
            if (!k) return null;
            icon.off(k);
            if (id > 0) { icon.mon(k, id); icon.level(k, id); icon.candy(k); }
            return k;
        }
    };

    // ------------------------------------------------------------------ thoại gem
    /** OpenOutOfGemPopupCmd (OutOfGemPopupData(tầng)): thoại thiếu gem dùng chung của Shop (BMShopPopups.outOfGem). */
    function outOfGem(host, layer) {
        if (typeof BMShopPopups !== 'undefined' && BMShopPopups.outOfGem) return BMShopPopups.outOfGem(host, layer);
        cc.log('BMMonsterPopups: chua nap BMShopPopups (thoai thieu gem)');
        return null;
    }
    /**
     * SignalManager.OpenDialogReplaceGoldWithGem 0x4872EC: cần = CeilToInt(thiếu x goldToGemRatio 0,06f); đủ gem hay không quyết
     * lúc MỞ thoại. Một nút "<sprite=0>{cần}" (mood 1), "Not enough gold! Buy missing {thiếu} gold?"; OK = accept (đủ) hoặc
     * OutOfGemPopup cùng tầng (m__0 0x487690).
     */
    function goldWithGem(host, layer, short, accept) {
        var need = BMProfile.goldGemCost(short), enough = need <= BMProfile.gem();
        return B.dialog(host, {
            text: 'Not enough gold! Buy missing ' + short + ' gold?', ok: B.ITEM_TEXT[0] + need, mood: 1, layer: layer,
            onOk: function () { if (enough) { if (accept) accept(); } else outOfGem(host, layer); }
        });
    }

    // ------------------------------------------------------------------ MonsterInfoPopup
    function info(host, id, o) {
        o = o || {};
        var D = BMData, P = BMProfile, R = BMRules, C = D.mc;
        if (!D.monsters[id] || !D.match[id]) return null;
        var layer = o.layer || 0;
        var p = B.open(host, 'monsterinfopopup', { layer: layer, spawn: true });
        var f = function (s) { return p.find(s); }, pb = 'popupBg/', fi = pb + 'MonsterFullInfo/', bt = pb + 'Buttons/';
        var ei = fi + 'elementInfo/';
        var n = {
            dim: f('transparent Bg'), inner: f(pb + 'innerBg'), close: f(pb + 'closeBtn'),
            wrapper: f(fi + 'monsterWrapper'), mon: f(fi + 'monsterWrapper/monster'), hl: f(fi + 'monsterWrapper/highlight'),
            ground: f(fi + 'groundCircle'), name: f(fi + 'MonsterNameText'), level: f(fi + 'levelText'), power: f(fi + 'powerText'),
            eleBg: f(ei + 'elementBg'), eleText: f(ei + 'elementBg/elementText'), detail: f(ei + 'detail box'),
            detailBg: f(ei + 'detail box/elementBg (1)'), detailEle: f(ei + 'detail box/elementBg (1)/elementText'),
            detailText: f(ei + 'detail box/detail text'),
            enh: f(fi + 'EnhanceButton'), enhText: f(fi + 'EnhanceButton/enhanceBtnText'), enhBg: f(fi + 'EnhanceButton/enhanceBtnBg'),
            enhHi: f(fi + 'EnhanceButton/enhanceBtnHighlight'),
            atk: f(pb + 'attackGroup/atkValue'), reco: f(pb + 'recoGroup/recoValue'), hp: f(pb + 'hpGroup/hpvalue'),
            tokText: f(pb + 'token/tokenText'), tokSprite: f(pb + 'token/tokenSprite'),
            maxInfo: f(bt + 'LevelMaxInform'), use: f(bt + 'UseButton'), lvBtn: f(bt + 'LevelupBtn'),
            lvText: f(bt + 'LevelupBtn/lvUpBtnText'), lvHi: f(bt + 'LevelupBtn/lvUpHighlight'),
            unlockBtn: f(bt + 'unlock btn'), unlockText: f(bt + 'unlock btn/unlockBtnText'), useText: f(bt + 'UseButton/UseSwitchText'),
            unlockHi: f(bt + 'unlock btn/unlockBtnHighlight')
        };
        var e = D.match[id].ele, c = eleBg(e), hex = HEX_ELE[e];
        var stars = new U.StarList(f(fi + 'StarListManager'), STAR_GAP.info);
        var st = { id: id, layer: layer, ele: e, star: P.star(id), max: R.maxStar(id), lv: P.level(id), locked: !P.isCaught(id),
                   cur: 0, req: 0, price: 0 };
        st.maxLv = R.maxLevel(st.star);
        p.id = id;
        p.n = n;
        p.stars = stars;
        p.state = st;

        // SetupData 0x2DDE00
        U.sprite(n.mon, U.mon(id));
        U.color(n.mon, st.locked ? COLORS.lockedColor : WHITE);
        U.color(n.hl, alpha(c, HIGHLIGHT_A));
        groundCol(n.ground, c);
        // monster.position: wrapper (BreathingEffect) tính ở tỉ lệ 1
        if (n.wrapper && n.mon) {
            placeGround(host, n.ground, n.wrapper.getPositionX() + n.mon.getPositionX(),
                        n.wrapper.getPositionY() + n.mon.getPositionY(), id, GROUND_K.info);
        }
        stars.init3(st.star, st.max, false);
        setElement(n.eleBg, n.eleText, e);
        textColor(n.name, c);
        L.setText(n.name, D.monsters[id].name);
        L.setText(n.level, 'LEVEL\n<size=180%><color=' + hex + '>' + st.lv + '</color></size><size=150%>/' + st.maxLv);
        L.setText(n.enhText, st.locked ? 'LOCKED' : 'ENHANCE');
        if (n.enh) n.enh.setVisible(st.star !== st.max);
        if (n.enhHi) n.enhHi.setVisible(st.star < st.max && st.lv === st.maxLv);
        U.color(n.enhBg, c);
        var s = stats(id, st.lv, st.star);
        L.setText(n.atk, String(s.atk));
        L.setText(n.reco, String(s.reco));
        L.setText(n.hp, String(s.hp));
        L.setText(n.power, 'POWER\n<color=' + hex + '><size=180%>' + powerOf(s));
        U.sprite(n.tokSprite, 'PokemonCollection/p' + id);
        // SetTokenText 0x2DEFC8: cần = khoá ? unlocktokenreqtomaxstar[sao tối đa] : sao x tokenreqperlv
        st.cur = P.tokens(id);
        st.req = st.locked ? C.unlocktokenreqtomaxstar[st.max] : st.star * C.tokenreqperlv;
        if (st.lv === st.maxLv) L.setText(n.tokText, '0');
        else L.setText(n.tokText, '<size=120%><color=' + (st.cur < st.req ? TOKEN_SHORT : TOKEN_OK) + '>' + st.cur +
                                  '</color></size>/' + st.req);
        [n.unlockBtn, n.unlockHi, n.lvBtn, n.lvHi, n.use, n.maxInfo].forEach(function (k) { if (k) k.setVisible(false); });
        // fb0911 việc 8 (anh 09/11 "khi đã ở trong slot battle team vẫn hiện nút use"): quái đang ở đội -> SWAP (đổi quái khác
        // vào ô của nó), chưa ở đội -> USE (chọn ô đội)
        st.inTeam = P.team().indexOf(id) >= 0;
        L.setText(n.useText, st.inTeam ? 'SWAP' : 'USE');
        if (!st.locked) {
            if (n.use) n.use.setVisible(true);
            if (st.maxLv <= st.lv) {
                if (n.maxInfo) n.maxInfo.setVisible(true);
                L.setText(n.maxInfo, st.star < st.max ? MSG.MAXED_ENH : MSG.MAXED);
            } else {
                if (n.lvBtn) n.lvBtn.setVisible(true);
                st.price = R.lvUpPrice(st.lv, st.star).gold;
                var gold = P.gold();
                L.setText(n.lvText, 'LEVEL UP ' + B.ITEM_TEXT[20] + ' <color=' + (gold < st.price ? HEX_RED : HEX_GOLD) + '>' +
                          st.price);
                if (n.lvHi) n.lvHi.setVisible(st.req <= st.cur && st.price <= gold);
            }
        } else {
            if (n.unlockBtn) n.unlockBtn.setVisible(true);
            if (n.unlockHi) n.unlockHi.setVisible(st.req <= st.cur);
        }

        function close() { if (!p.closed) p.close(); }
        /** OnEnhanceBtnClicked 0x2DF238: khoá thì thôi; không thì EvolvePopup tầng 2 rồi đóng. */
        function onEnhance() {
            if (p.closed || st.locked) return;
            evolve(host, id, { layer: 2 });
            close();
        }
        /** Thoại "Not enough TOKENS! Replace with gems?" tầng + 1, nút "<sprite=0>{gem}"; OK: đủ gem -> go(), thiếu -> OutOfGem. */
        function tokenDialog(gem, go) {
            B.dialog(host, {
                text: MSG.TOKENS, ok: B.ITEM_TEXT[0] + gem, mood: 1, layer: layer + 1,
                onOk: function () {
                    if (gem <= P.gem()) go();
                    else outOfGem(host, Math.max(2, layer));
                }
            });
        }
        function openUnlock() {
            if (p.closed) return;
            unlock(host, id, { layer: Math.max(2, layer) });
            close();
        }
        /**
         * OnUnlockBtnClicked 0x2DF39C: đủ token -> UnlockMonsterPopup tầng Max(2, tầng) rồi đóng; thiếu -> sfx_not_enough_gem, có
         * token thì thoại đổi gem phần thiếu (m__0 0x2E0340), 0 token thì "Collect TOKENS in battles or chests to summon!".
         */
        function onUnlock() {
            if (p.closed) return;
            if (st.req <= st.cur) { openUnlock(); return; }
            sound('sfx_not_enough_gem');
            if (st.cur > 0) tokenDialog(BMEconomy.missingTokenGem(id, st.req - st.cur), openUnlock);
            else B.dialog(host, { text: MSG.COLLECT, ok: 'OK', mood: 1, layer: layer + 1 });
        }
        /** OpenLevelupPopup 0x2DFF44: LevelupPopupData(id, lên cấp, tầng 2) rồi đóng. */
        function openLevelUp() {
            if (p.closed) return;
            levelUp(host, id, { layer: 2 });
            close();
        }
        /**
         * OnLevelupBtnClicked 0x2DF968: đủ token và vàng -> LevelUpPopup; không thì sfx_not_enough_gem, thiếu token -> thoại đổi
         * gem (token thiếu + CeilToInt(vàng thiếu x 0,06) nếu thiếu cả vàng), chỉ thiếu vàng -> OpenDialogReplaceGoldWithGem
         * tầng + 1.
         */
        function onLevelUp() {
            if (p.closed) return;
            var gold = P.gold();
            if (st.req <= st.cur && st.price <= gold) { openLevelUp(); return; }
            sound('sfx_not_enough_gem');
            if (st.cur < st.req) {
                var gem = BMEconomy.missingTokenGem(id, st.req - st.cur);
                if (gold < st.price) gem += P.goldGemCost(st.price - gold);
                tokenDialog(gem, openLevelUp);
            } else goldWithGem(host, layer + 1, st.price - gold, openLevelUp);
        }
        /**
         * OnUseButtonClicked 0x2E005C: SwitchMemberDataPackage(id, tầng 1) rồi đóng. fb0911 việc 11: mở từ tab Team (sảnh đang ở
         * trang Team) thì đóng rồi CHỌN TẠI CHỖ trên tab (BMTeamTab.pickFor / pickSlotFor) thay popup kéo thả.
         */
        function onUse() {
            if (p.closed) return;
            var tab = host && host.tabs ? host.tabs[1] : null;
            if (tab && tab.pickFor && host.cur === 1) {
                var j = P.team().indexOf(id);
                close();
                if (j >= 0) tab.pickFor(j);
                else tab.pickSlotFor(id);
                return;
            }
            switchMember(host, id, { layer: 1 });
            close();
        }
        /** SetDetailBox 0x3285B8 (SỬA 4: hệ đang hiện): ô hệ + "Weak against: ..., \n\nResistant against: ..., ". */
        function onDetail() {
            if (p.closed || !n.detail) return;
            setElement(n.detailBg, n.detailEle, e);
            var weak = 'Weak against: ', res = 'Resistant against: ', T = D.typeChart;
            for (var i = 0; i < T.length; i++) {
                var v = T[i][e];
                if (v >= 1) { if (v > 1) weak += ELEMENT_TEXT[i] + ', '; }
                else res += ELEMENT_TEXT[i] + ', ';
            }
            L.setText(n.detailText, weak + '\n\n' + res);
            n.detail.setVisible(true);
        }
        function onCloseDetail() { if (n.detail) n.detail.setVisible(false); }
        // thứ tự đăng ký = thứ tự gần camera: nền tối (đóng) < innerBg (BoxCollider không nút, chặn chạm) < các nút <
        // hộp chi tiết hệ (z -2 trước cả popup, nuốt mọi chạm khi bật)
        p.on(n.dim, close);
        if (n.inner && n.inner._def && n.inner._def.box) p.on(n.inner, function () {}, { rect: n.inner._def.box, press: false });
        p.on(n.close, close);
        p.on(n.use, onUse);
        p.on(n.lvBtn, onLevelUp);
        p.on(n.unlockBtn, onUnlock);
        p.on(n.eleBg, onDetail);
        p.on(n.enh, onEnhance);
        p.on(n.detail, onCloseDetail);
        p.onBack = close;
        p.press = { close: close, enhance: onEnhance, unlock: onUnlock, levelUp: onLevelUp, use: onUse, detail: onDetail,
                    closeDetail: onCloseDetail };
        // wow 05/11: khung trượt + rơi như gốc; ba ô chỉ số + ô token bung so le khi khung chạm đích
        L.fx.popup(p, { items: [f(pb + 'attackGroup'), f(pb + 'recoGroup'), f(pb + 'hpGroup'), f(pb + 'token')] });
        return opened('info', p);
    }

    // ------------------------------------------------------------------ LevelUpPopup
    function levelUp(host, id, o) {
        o = o || {};
        var D = BMData, P = BMProfile, R = BMRules, C = D.mc, E = BMEconomy;
        if (!D.monsters[id] || !D.match[id]) return null;
        var enh = !!o.enhance, layer = o.layer === undefined ? 2 : o.layer;
        var lv = P.level(id), star = P.star(id), max = R.maxStar(id), e = D.match[id].ele, c = eleBg(e), hex = HEX_ELE[e];
        var p = B.open(host, 'leveluppopup', { layer: layer, effect: false });
        var f = function (s) { return p.find(s); };
        var n = {
            mon: f('monster'), name: f('monster/MonsterName'), starNode: f('monster/StarListManager'),
            newStar: f('monster/StarListManager/highlightNewStar'), ground: f('monster/groundCircle (1)'),
            level: f('monster/MonsterLevel'), hl: f('monster/monsterHighlight'), cont: f('continueBtn (1)'), sample: f('statGroup')
        };
        var stars = new U.StarList(n.starNode, STAR_GAP.levelUp);
        p.id = id;
        p.n = n;
        p.enhance = enh;
        p.stars = stars;
        // LevelupPopupManager.Init 0x37002C
        U.sprite(n.mon, U.mon(id));
        U.color(n.hl, alpha(c, HIGHLIGHT_A));
        groundCol(n.ground, c);
        placeGround(host, n.ground, 0, 0, id, GROUND_K.levelUp);
        textColor(n.name, c);
        L.setText(n.name, D.monsters[id].name);
        if (n.starNode) n.starNode.setVisible(enh);
        if (n.level) n.level.setVisible(!enh);
        if (!enh) L.setText(n.level, 'LEVEL ' + (lv + 1));
        else {
            stars.init3(star + 1, max, false);
            // lastStarHighlight.position = sao mới + (0, 0, -0,1): trước sao đó
            var ns = stars.list[star];
            if (n.newStar && ns) {
                n.newStar.setPosition(ns.getPositionX(), ns.getPositionY());
                n.newStar.setLocalZOrder(100);
            }
        }
        var num = enh ? 4 : 3, lines = statLines(n.sample, 4), k = enh ? 1 : 0, i;
        var x = -0.5 * (num - 1) * STATS_DIS, y = n.sample ? n.sample.getPositionY() : 0;
        for (i = 0; i < num && i < lines.length; i++) lines[i].setPosition(x + i * STATS_DIS, y);
        if (lines[3]) lines[3].setVisible(enh);
        var o1 = stats(id, lv, star), o2 = stats(id, lv + (enh ? 0 : 1), star + (enh ? 1 : 0));
        if (enh) statInit(lines[0], 'Level max', C.maxlevelperstar * star, C.maxlevelperstar + C.maxlevelperstar * star, true, hex);
        if (lines[k]) statInit(lines[k], 'attack', o1.atk, o2.atk, false, hex);
        if (lines[k + 1]) statInit(lines[k + 1], 'recovery', o1.reco, o2.reco, false, hex);
        if (lines[k + 2]) statInit(lines[k + 2], 'health', o1.hp, o2.hp, false, hex);
        p.lines = lines;
        p.num = num;
        // OpenLevelUpPopupCmd.Execute 0x2E9D9C: áp ngay lúc mở
        var gem0 = P.gem();
        if (enh) E.enhance(id);
        else {
            E.levelUp(id);
            if (P.gem() !== gem0) trig(EV.GEM);        // SỬA 6
            trig(EV.GOLD);
        }
        // ShowNextStats: tắt CONTINUE, 0,35 s, mỗi dòng ShowNewValue(true, true) cách 0,55 s, xong bật CONTINUE
        if (n.cont) n.cont.setVisible(false);
        var acts = [cc.delayTime(0.35)];
        for (i = 0; i < num; i++) {
            acts.push(cc.callFunc((function (line) {
                return function () { if (!p.closed) statShow(host, p, line, true); };
            })(lines[i])));
            acts.push(cc.delayTime(0.55));
        }
        acts.push(cc.callFunc(function () {
            if (p.closed || !n.cont) return;
            n.cont.setVisible(true);
            L.fx.popup(p, { t0: 0, main: n.cont });          // wow 05/11: CONTINUE bung, thở + vệt sáng
        }));
        p.node.runAction(cc.sequence(acts));
        // wow 05/11 (mở tức thì như gốc): quái bung + loé + chùm lấp lánh
        L.fx.head(n.mon, 0.02, { dy: 120, s: 620 });
        levelUpWow(host, p, n, lv, enh);
        /** OnContinueBtnClicked 0x371524: sự kiện 5001 (id), MonsterInfoPopup tầng 0, đóng. */
        function onContinue() {
            if (p.closed) return;
            trig(EV.TEAM_INFO, id);
            info(host, id, { layer: 0 });
            p.close();
        }
        p.on(n.cont, onContinue);
        p.onBack = function () { if (n.cont && n.cont.isVisible()) onContinue(); };
        p.press = { cont: onContinue };
        return opened('levelUp', p);
    }

    /**
     * fb0911 3d (anh 09/11 màn LÊN CẤP "nền tối trơn, không wow", cùng tinh thần màn lên cấp Monster Hunter anh duyệt): nền
     * rừng chạng vạng BG_daily phủ màn (như popup thưởng), ruy băng teal "LEVEL UP!" / "STAR UP!" bung, quầng tia lb_chest_rays
     * xoay sau quái, lấp lánh quanh quái, cấp cũ -> mới (LV_T s: đổi chữ + nảy + chùm sáng). Chỉ khi layout có luRibbon.
     */
    function levelUpWow(host, p, n, lv, enh) {
        var rib = p.find('luRibbon'), rays = p.find('luRays');
        if (!rib) return;
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);
        L.setText(p.find('luRibbon/luTitle'), enh ? 'STAR UP!' : 'LEVEL UP!');
        L.fx.pop(rib, 0.05);
        if (rays) {
            rays.runAction(cc.repeatForever(cc.rotateBy(RAY_T, 360)));
            L.fx.pop(rays, 0);
        }
        var mx = n.mon ? n.mon.getPositionX() : 0, my = n.mon ? n.mon.getPositionY() : 0, par = n.mon ? n.mon.getParent() : p.node;
        for (var i = 0; i < SPARKS.length; i++) {
            L.fx.twinkle(par, mx + SPARKS[i][0], my + SPARKS[i][1], 40, { s: 54 + (i % 3) * 10, delay: 0.25 + i * 0.12, dz: -1.6 });
        }
        if (enh || !n.level) return;
        L.setText(n.level, 'LEVEL ' + lv);
        n.level.runAction(cc.sequence(cc.delayTime(LV_T), cc.callFunc(function () {
            if (p.closed) return;
            L.setText(n.level, 'LEVEL ' + (lv + 1));
            L.punchScale(n.level, 0.3, 0.3, 0.35, 10, 1);
            L.fx.burst(n.mon || p.node, 0, 303, 40, { n: 10, r: 150, s: 40 });
        })));
    }

    // ------------------------------------------------------------------ EvolvePopup
    function evolve(host, id, o) {
        o = o || {};
        var D = BMData, P = BMProfile, R = BMRules, C = D.mc, T = B.ITEM_TEXT;
        if (!D.monsters[id] || !D.match[id]) return null;
        var layer = o.layer === undefined ? 2 : o.layer;
        var lv = P.level(id), star = P.star(id), max = R.maxStar(id), maxLv = R.maxLevel(star);
        var e = D.match[id].ele, c = eleBg(e), hex = HEX_ELE[e];
        var p = B.open(host, 'evolvepopup', { layer: layer, effect: false });
        L.fitLayouts(p.node, host.hy, host.hx);
        var f = function (s) { return p.find(s); };
        var n = {
            mon: f('monster'), name: f('monster/monsterName'), starNode: f('monster/StarListManager'),
            ground: f('monster/groundCircle'), hl: f('monster/monsterHighlight'), sample: f('statGroup'),
            stone: f('StoneEnhanceRequireObj/stoneRequireText'), close: f('layout/closeBtn (1)'), enh: f('layout/EnhanceBtn'),
            enhHi: f('layout/EnhanceBtn/enhanceHighlight'), req: f('layout/levelRequireBtn'),
            reqText: f('layout/levelRequireBtn/levelRequireText')
        };
        var stars = new U.StarList(n.starNode, STAR_GAP.evolve);
        p.id = id;
        p.n = n;
        p.stars = stars;
        // EvolvePopupManager.Init 0x3298E4
        U.sprite(n.mon, U.mon(id));
        U.color(n.hl, alpha(c, HIGHLIGHT_A));
        groundCol(n.ground, c);
        placeGround(host, n.ground, 0, 0, id, GROUND_K.evolve);
        textColor(n.name, c);
        L.setText(n.name, D.monsters[id].name);
        stars.init3(star + 1, max, true);
        var lines = statLines(n.sample, 4), x = -0.5 * 3 * STATS_DIS, y = n.sample ? n.sample.getPositionY() : 0, i;
        for (i = 0; i < lines.length; i++) lines[i].setPosition(x + i * STATS_DIS, y);
        var o1 = stats(id, lv, star), o2 = stats(id, lv, star + 1);
        statInit(lines[0], 'Level max', maxLv, C.maxlevelperstar + maxLv, true, hex);
        if (lines[1]) statInit(lines[1], 'attack', o1.atk, o2.atk, true, hex);
        if (lines[2]) statInit(lines[2], 'recovery', o1.reco, o2.reco, true, hex);
        if (lines[3]) statInit(lines[3], 'health', o1.hp, o2.hp, true, hex);
        p.lines = lines;
        // GetMonsterStoneInfo (BMEconomy.stoneInfo): "<size=130%>{đá}</size><size=120%><color={đỏ / xanh}>{có}</color></size>/{cần}",
        // dòng đá cấp 2 nối "         <size=230%>..."
        var stones = BMEconomy.stoneInfo(id), txt = '', enough = true;
        for (i = 0; i < stones.length; i++) {
            var s = stones[i];
            txt += (i ? '         <size=230%>' : '<size=130%>') + T[s.type] + '</size><size=120%><color=' +
                   (s.have < s.need ? STONE_SHORT : STONE_OK) + '>' + s.have + '</color></size>/' + s.need;
            enough = enough && s.need <= s.have;
        }
        L.setText(n.stone, txt);
        if (n.req) n.req.setVisible(lv < maxLv);
        if (n.enh) n.enh.setVisible(maxLv <= lv);
        if (n.enhHi) n.enhHi.setVisible(maxLv <= lv && enough);
        if (lv < maxLv) {
            L.setText(n.reqText, 'level required: <color=#CC0000FF>' + maxLv + '</color>\n<size=75%>current level: ' + lv);
        }
        p.enough = enough;
        p.stones = stones;
        /** OnCloseBtnClicked 0x32B124: MonsterInfoPopup tầng 0 rồi đóng. */
        function onClose() {
            if (p.closed) return;
            info(host, id, { layer: 0 });
            p.close();
        }
        /**
         * OnEnhanceBtnClicked 0x32B22C: đủ đá -> LevelupPopupData(id, lên sao, tầng 2) rồi đóng; thiếu -> thoại tầng + 1 (không
         * tiếng) "Not enough Enhance Stone! ..." / OK.
         */
        function onEnhance() {
            if (p.closed) return;
            if (!enough) {
                B.dialog(host, { text: MSG.STONE, ok: 'OK', mood: 1, layer: layer + 1 });
                return;
            }
            levelUp(host, id, { enhance: true, layer: 2 });
            p.close();
        }
        p.on(n.close, onClose);
        p.on(n.enh, onEnhance);
        p.onBack = onClose;
        p.press = { close: onClose, enhance: onEnhance };
        // StarListManager.Update: sao mới nháy 0,25 s
        p.node.schedule(function (dt) { if (!p.closed) stars.update(dt); }, 0);
        // wow 05/11 (mở tức thì như gốc): quái bung + loé, ô đá + nút yêu cầu cấp bung, ENHANCE thở + vệt sáng
        L.fx.head(n.mon, 0.02, { dy: 120, s: 620 });
        L.fx.popup(p, { t0: 0.15, items: [f('StoneEnhanceRequireObj'), n.req], main: n.enh });
        return opened('evolve', p);
    }

    // ------------------------------------------------------------------ UnlockMonsterPopup
    function unlock(host, id, o) {
        o = o || {};
        var D = BMData, P = BMProfile, R = BMRules;
        if (!D.monsters[id] || !D.match[id]) return null;
        var layer = o.layer === undefined ? 2 : o.layer, e = D.match[id].ele, c = eleBg(e);
        var p = B.open(host, 'unlockmonsterpopup', { layer: layer, effect: false });
        var f = function (s) { return p.find(s); };
        var n = {
            mon: f('monster'), level: f('monster/MonsterLevel'), name: f('monster/MonsterName'),
            starNode: f('monster/StarListManager'), ground: f('monster/groundCircle (1)'), hl: f('monster/monsterHighlight'),
            tokText: f('monster/token (1)/tokenText'), tok: f('monster/token (1)/tokenSprite'), done: f('monster/unlockText'),
            cont: f('continueBtn (1)')
        };
        var stars = new U.StarList(n.starNode, STAR_GAP.unlock);
        var cur = P.tokens(id), req = BMEconomy.unlockTokens(id), tokens = [], i;
        p.id = id;
        p.n = n;
        p.stars = stars;
        // Init 0x290858: 6 bản sao tokenSprite (ẩn), chữ / sao / cấp, quái màu khoá, chữ UNLOCKED! màu hệ (ẩn)
        for (i = 0; n.tok && i < UNLOCK_TOKENS; i++) {
            var t = L.build(n.tok._def, {});
            n.tok.getParent().addChild(t, L.zOrder(n.tok._def));
            L.restamp(t);
            U.sprite(t, 'PokemonCollection/p' + id);
            t.setVisible(false);
            tokens.push(t);
        }
        p.tokens = tokens;
        textColor(n.name, c);
        L.setText(n.name, D.monsters[id].name);
        stars.init3(P.star(id), R.maxStar(id), false);
        L.setText(n.level, 'LEVEL ' + P.level(id));
        U.sprite(n.mon, U.mon(id));
        U.color(n.mon, COLORS.lockedColor);
        U.color(n.hl, alpha(c, HIGHLIGHT_A));
        groundCol(n.ground, c);
        placeGround(host, n.ground, 0, 0, id, GROUND_K.unlock);
        textColor(n.done, c);
        if (n.done) n.done.setVisible(false);
        L.setText(n.tokText, '<size=120%>' + cur + '</size>/' + req);
        U.sprite(n.tok, 'PokemonCollection/p' + id);
        if (n.cont) n.cont.setVisible(false);
        // AddToPokedex + trừ token / gem + vào đội nếu còn chỗ (BMEconomy.summon; EXP cộng luôn ở đó)
        var gem0 = P.gem();
        BMEconomy.summon(id);
        if (P.gem() !== gem0) trig(EV.GEM);
        trig(EV.CHANGE_TEAM);
        var tp = n.tok ? cc.p(n.tok.getPositionX(), n.tok.getPositionY()) : cc.p(0, 0);
        function monLocal() {
            var par = n.tok ? n.tok.getParent() : null;
            return par && n.mon ? par.convertToNodeSpace(n.mon.convertToWorldSpace(cc.p(0, 0))) : cc.p(0, 0);
        }
        function step(fn) { return cc.callFunc(function () { if (!p.closed) fn(); }); }
        // UnlockSequence (MoveNext 0x2918DC)
        var s1 = function () { if (n.mon) n.mon.setScale(1); };
        var s2 = function () {
            L.setText(n.tokText, '<size=120%>' + Math.max(0, cur - req) + '</size>/' + req);     // SỬA 2
            for (var j = 0; j < tokens.length; j++) {
                var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 150;
                tokens[j].setPosition(tp.x, tp.y);
                tokens[j].setVisible(true);
                tokens[j].runAction(oq(cc.moveTo(0.5, tp.x + Math.cos(a) * d, tp.y + Math.sin(a) * d)));
            }
            sound('sfx_levelup');
        };
        var s3 = function () {
            var m = monLocal();
            for (var j = 0; j < tokens.length; j++) {
                tokens[j].runAction(iq(cc.moveTo(j === 0 ? 1 : 0.85 + Math.random() * 0.15, m.x, m.y)));
            }
        };
        var s4 = function () {
            U.color(n.mon, WHITE);
            L.punchScale(n.mon, -0.1, 0.2, 0.3, 10, 1);
            U.fx(host, n.mon, p.z + 1);
            sound('sfx_evolve');
            for (var j = 0; j < tokens.length; j++) tokens[j].setVisible(false);
            if (n.done) {
                n.done.setScale(1.1);
                n.done.setVisible(true);
                n.done.runAction(cc.scaleTo(0.3, 1));
                // wow 05/11: chùm lấp lánh quanh chữ UNLOCKED!
                L.fx.burst(n.done.getParent(), n.done.getPositionX(), n.done.getPositionY(), n.done.getLocalZOrder() + 1,
                           { n: 9, r: 240, s: 50 });
            }
        };
        var s5 = function () { U.fx(host, n.mon, p.z + 1); };
        var s6 = function () {
            var q = n.mon ? U.stagePos(host, n.mon) : cc.p(0, 0);
            B.collect(host, { x: q.x - 350, y: q.y, to: 'exp', q: BMData.mc.expreward, n: 5, r: 120, type: 19, z: p.z + 2 });
            if (n.cont) { n.cont.setVisible(true); L.fx.popup(p, { t0: 0, main: n.cont }); }    // wow 05/11
        };
        p.node.runAction(cc.sequence(step(s1), cc.delayTime(0.7), step(s2), cc.delayTime(0.7), step(s3), cc.delayTime(1.05),
                                     step(s4), cc.delayTime(0.3), step(s5), cc.delayTime(0.3), step(s6)));
        /** OnContinueBtnClicked 0x2917B8: MonsterInfoPopup cùng tầng rồi đóng. */
        function onContinue() {
            if (p.closed) return;
            info(host, id, { layer: layer });
            p.close();
        }
        p.on(n.cont, onContinue);
        p.onBack = function () { if (n.cont && n.cont.isVisible()) onContinue(); };
        p.press = { cont: onContinue };
        return opened('unlock', p);
    }

    // ------------------------------------------------------------------ SwitchMemberPopup
    /**
     * InitSwitchMemberPopup 0x422750: ứng viên (GetCandidateId: đã trong đội -> -1); ô thả (NewDropZone i) về chỗ ô đội i
     * (InitObjectPosition); thành viên i = Init(đội[i], i, chỗ i), chỉ hiện khi đội[i] >= 1, rung DORotate((0, 0, 1), 0,1 s)
     * Yoyo mãi; ô thả khoá (LockPos, không nhận thả) khi đội[i] < 1. Không ứng viên: chữ SWITCH_MEMBER_POS, InstructorText
     * lên 4 m, RESUME lên 3 m, ẩn ứng viên. Có ứng viên: chữ SWITCH_MONSTER_TEXT, ứng viên Init(id, -1, chỗ của nó).
     */
    function switchMember(host, candidate, o) {
        o = o || {};
        var D = BMData, P = BMProfile, MAX = P.MAX_TEAM, i;
        var layer = o.layer === undefined ? 1 : o.layer;
        var team = P.team(), cand = candidate > 0 && team.indexOf(candidate) < 0 ? candidate : -1;
        var p = B.open(host, 'switchmemberpopup', { layer: layer, effect: false });
        var root = p.node, f = function (s) { return p.find(s); };
        var box = f('BattleTeamContainer'), cc2 = f('CandidateContainer');
        var n = { team: box, candBox: cc2, text: f('CandidateContainer/InstructorText'), cand: f('CandidateContainer/NewMonsterIcon (5)'),
                  resume: f('bg (1)/resumeBtn'), wiki: f('bg (1)/tabBehind (1)') };
        var items = [], slots = [];
        function toRoot(node) { return root.convertToNodeSpace(node.convertToWorldSpace(cc.p(0, 0))); }
        function fromRoot(node, q) { return node.getParent().convertToNodeSpace(root.convertToWorldSpace(q)); }
        for (i = 0; i < MAX; i++) {
            var ic = f('BattleTeamContainer/NewMonsterIcon' + (i ? ' (' + i + ')' : ''));
            var dz = f('BattleTeamContainer/NewDropZone' + (i ? ' (' + i + ')' : ''));
            if (dz && ic) dz.setPosition(ic.getPositionX(), ic.getPositionY());
            slots.push({ n: dz, lock: dz ? L.find(dz, 'LockPos') : null, empty: dz ? L.find(dz, 'EmptyPos') : null, item: null,
                         locked: false, i: i });
            items.push({ n: ic, id: 0, pos: -1, ret: null, origin: null, slot: null });
        }
        var candItem = { n: n.cand, id: cand, pos: -1, ret: null, origin: null, slot: null };
        var st = { changed: false, add: cand > 0, drag: null, closing: false };
        p.id = cand;
        p.n = n;
        p.items = items;
        p.slots = slots;
        p.cand = candItem;
        p.state = st;
        /** SwitchMemberDragItem.Init 0x4216CC. */
        function initItem(it, id, pos) {
            it.id = id;
            icon.init(it.n, id);
            it.pos = pos;
            it.ret = toRoot(it.n);
            it.origin = it.ret;
            if (pos >= 0) {
                it.n.stopAllActions();
                it.n.setRotation(0);
                it.n.runAction(cc.repeatForever(cc.sequence(oq(cc.rotateTo(0.1, -1)), iq(cc.rotateTo(0.1, 0)))));
            }
        }
        if (cand < 1) {
            L.setText(n.text, D.loc.SWITCH_MEMBER_POS);
            if (n.text) n.text.setPositionY(n.text.getPositionY() + 400);
            if (n.resume) n.resume.setPositionY(n.resume.getPositionY() + 300);
            if (n.cand) n.cand.setVisible(false);
        } else {
            L.setText(n.text, D.loc.SWITCH_MONSTER_TEXT);
            if (n.cand) { n.cand.setVisible(true); initItem(candItem, cand, -1); }
        }
        for (i = 0; i < MAX; i++) {
            var it = items[i], sl = slots[i];
            if (!it.n) continue;
            initItem(it, team[i] || 0, i);
            it.n.setVisible(team[i] >= 1);
            it.slot = sl;
            sl.item = it;
            // SwitchMemberSlot.Init 0x422F90 (khoá = ô trống = đội[i] < 1): BoxCollider tắt (không nhận thả, không chặn chạm),
            // LockPos bật, EmptyPos = trống && !khoá (luôn tắt)
            sl.locked = !(team[i] >= 1);
            if (sl.lock) sl.lock.setVisible(sl.locked);
            if (sl.empty) sl.empty.setVisible(false);
        }
        /**
         * OnBeginDrag dời icon z -2 (lên trước mọi icon, kể cả khung ứng viên); returnPos giữ z gốc nên DOMove về returnPos trả
         * icon về lớp cũ khi tới nơi: cocos nâng localZOrder icon + khung chứa, hạ lại ở cuối moveBack.
         */
        function raise(it) {
            var par = it.n.getParent();
            it.up = true;
            it.n.setLocalZOrder(L.zOrder(it.n._def) + RAISE_Z);
            if (par && par._def) par.setLocalZOrder(L.zOrder(par._def) + RAISE_Z);
        }
        function lower(it) {
            if (!it.up) return;
            it.up = false;
            it.n.setLocalZOrder(L.zOrder(it.n._def));
            var par = it.n.getParent(), all = items.concat([candItem]);
            for (var j = 0; j < all.length; j++) if (all[j].up && all[j].n && all[j].n.getParent() === par) return;
            if (par && par._def) par.setLocalZOrder(L.zOrder(par._def));
        }
        /**
         * MoveBackToReturnPos 0x42192C: id < 1 thì EmptyPos của ô bật; DOMove về returnPos (OutQuad), xong (m__0 0x421FF0) id >= 1
         * thì EmptyPos tắt.
         */
        function moveBack(it, dur) {
            if (!it.n) return;
            if (it.id < 1 && it.slot && it.slot.empty) it.slot.empty.setVisible(true);
            var q = fromRoot(it.n, it.ret);
            it.n.stopActionByTag(MOVE_TAG);
            var a = cc.sequence(oq(cc.moveTo(dur, q.x, q.y)), cc.callFunc(function () {
                lower(it);
                if (it.id >= 1 && it.slot && it.slot.empty) it.slot.empty.setVisible(false);
            }));
            a.setTag(MOVE_TAG);
            it.n.runAction(a);
        }
        /** Lưu đội (TurnOffPopup / OnDrop / OnClickTeamMemberToSwap): mọi icon có memberPos >= 0 ghi vào ô đó, sự kiện 1. */
        function save() {
            var all = items.concat([candItem]);
            for (var j = 0; j < all.length; j++) if (all[j].pos >= 0) P.updateTeam(all[j].pos, all[j].id);
            trig(EV.CHANGE_TEAM);
        }
        function closeLater(delay) {
            st.closing = true;
            p.node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { if (!p.closed) p.close(); })));
        }
        /** OnBackgroundClicked 0x42301C (nền + RESUME): đội đổi thì lưu + sự kiện 1; TurnOffPopupTimer(0) đóng. */
        function onBackground() {
            if (p.closed || st.closing) return;
            if (st.changed) save();
            p.close();
        }
        /** Đổi chỗ thành viên `it` với ứng viên (SỬA 3, 5), lưu, đóng sau 0,5 s. */
        function swapWithCandidate(it) {
            var r = it.ret;
            it.ret = candItem.ret;
            candItem.ret = r;
            candItem.pos = it.pos;
            it.pos = -1;
            moveBack(candItem, MOVE_DUR);
            moveBack(it, MOVE_DUR);
            st.changed = true;
            save();
            closeLater(CLOSE_DELAY);
        }
        /** OnIconClicked 0x421CF8: chỉ khi đang thêm quái mới và quái chạm đang trong đội (SỬA 5: theo đội đang lưu). */
        function onIcon(it) {
            if (p.closed || st.closing || !st.add || it === candItem) return;
            if (st.drag && st.drag.it === it && st.drag.on) return;     // chạm đã thành kéo
            if (!(it.id >= 1) || P.team().indexOf(it.id) < 0 || it.pos < 0) return;
            swapWithCandidate(it);
        }
        /** SwitchMemberSlot.OnDrop 0x4237CC. */
        function onDrop(sl, it) {
            var other = sl.item;
            if (!other || it.pos === other.pos) return;
            st.changed = true;
            var r = it.ret;
            if (it.pos >= 0) {
                // thành viên <-> thành viên: đổi ô, returnPos, memberPos; chỉ lưu khi đóng
                var s0 = it.slot;
                other.slot = s0;
                it.slot = sl;
                it.ret = other.ret;
                other.ret = r;
                var k = other.pos;
                other.pos = it.pos;
                it.pos = k;
                if (s0) s0.item = other;
                sl.item = it;
                moveBack(other, MOVE_DUR);
                moveBack(it, MOVE_DUR);
                return;
            }
            // ứng viên vào ô của `other`: lưu + sự kiện 1 ngay, đóng sau iconMoveDuration + 0,2 s
            it.pos = other.pos;
            it.ret = other.ret;
            other.ret = r;
            other.pos = -1;
            moveBack(other, MOVE_DUR);
            moveBack(it, MOVE_DUR);
            save();
            closeLater(CLOSE_DELAY);
        }
        /** Ô thả dưới điểm chạm (không khoá); trùng nhiều ô thì ô có tâm gần nhất. */
        function slotAt(pt) {
            var best = null, bd = 0;
            for (var j = 0; j < slots.length; j++) {
                var sl = slots[j], b = sl.n && sl.n._def ? sl.n._def.box : null;
                if (!b || sl.locked || !L.shown(sl.n)) continue;
                var lp = sl.n.convertToNodeSpace(pt), dx = lp.x - b[0], dy = lp.y - b[1];
                if (Math.abs(dx) > b[2] / 2 || Math.abs(dy) > b[3] / 2) continue;
                var d = dx * dx + dy * dy;
                if (!best || d < bd) { best = sl; bd = d; }
            }
            return best;
        }
        function itemAt(pt) {
            var all = [candItem].concat(items);
            for (var j = 0; j < all.length; j++) {
                var it = all[j], b = it.n ? it.n._hit : null;
                if (!b || !(it.id >= 1) || !L.shown(it.n)) continue;
                var lp = it.n.convertToNodeSpace(pt);
                if (Math.abs(lp.x - b[0]) <= b[2] / 2 && Math.abs(lp.y - b[1]) <= b[3] / 2) return it;
            }
            return null;
        }
        // tk2dUIDragItem_Custom: nhấn icon -> đệm vùng chết 0,15 m; ra khỏi vùng chết -> OnBeginDrag 0x421A68 (z -2, EmptyPos
        // ô đang gắn bật; KHÔNG DOKill: icon thành viên vẫn rung), icon theo ngón tay giữ độ lệch; nhả -> ô thả dưới ngón tay
        // (OnDrop) hoặc TriggerFailedDropEvent 0xD70DB0 (về _originPosition lúc mở popup) + OnEndDragFailed 0x421C18
        // (MoveBackToReturnPos 0,1 s, EmptyPos tắt)
        p.scope.watch = {
            began: function (pt) {
                st.drag = null;
                if (p.closed || st.closing) return;
                var it = itemAt(pt);
                if (it) st.drag = { it: it, start: root.convertToNodeSpace(pt), on: false, off: null };
            },
            moved: function (pt) {
                var d = st.drag;
                if (!d || p.closed) return;
                var it = d.it, q = root.convertToNodeSpace(pt);
                if (!d.on) {
                    if (cc.pDistance(q, d.start) <= DEAD_ZONE) return;
                    d.on = true;
                    var cur = toRoot(it.n);
                    d.off = cc.p(cur.x - q.x, cur.y - q.y);
                    it.n.stopActionByTag(MOVE_TAG);
                    raise(it);
                    if (it.slot && it.slot.empty) it.slot.empty.setVisible(true);
                }
                var w = fromRoot(it.n, cc.p(q.x + d.off.x, q.y + d.off.y));
                it.n.setPosition(w.x, w.y);
            },
            ended: function (pt, cancel) {
                var d = st.drag;
                st.drag = null;
                if (!d || !d.on || p.closed) return;
                var it = d.it, sl = cancel ? null : slotAt(pt);
                if (sl) { onDrop(sl, it); return; }
                var q = fromRoot(it.n, it.origin);
                it.n.setPosition(q.x, q.y);
                moveBack(it, FAIL_DUR);
                if (it.slot && it.slot.empty) it.slot.empty.setVisible(false);
            }
        };
        // thứ tự gần camera (Physics.Raycast của tk2dUIManager trúng collider gần nhất, collider không có tk2dUIItem thì
        // nuốt chạm): nền popup (OnBackgroundClicked) < ô thả còn mở (BoxCollider không nút: chạm khung ô không đóng popup)
        // < tab Encyclopedia (OnWikiTabClicked: SwitchMemberManager không có hàm này, không làm gì) < icon quái
        p.on(root, onBackground);
        slots.forEach(function (sl) {
            if (sl.n && sl.n._def && sl.n._def.box) {
                p.on(sl.n, function () {}, { rect: sl.n._def.box, press: false, within: function () { return !sl.locked; } });
            }
        });
        if (n.wiki) p.on(n.wiki, function () {});
        [candItem].concat(items).forEach(function (it) {
            if (it.n) p.on(it.n, function () { onIcon(it); }, { press: false });
        });
        p.onBack = onBackground;
        p.press = { background: onBackground, icon: onIcon, drop: onDrop };
        return opened('switch', p);
    }

    return {
        info: info, levelUp: levelUp, evolve: evolve, unlock: unlock, switchMember: switchMember,
        outOfGem: outOfGem, goldWithGem: goldWithGem, icon: icon, stats: stats, power: power, powerOf: powerOf, hooks: hooks,
        ELEMENT_TEXT: ELEMENT_TEXT, HEX_ELE: HEX_ELE, TIER_RADIUS: TIER_RADIUS, GROUND_K: GROUND_K, STAR_GAP: STAR_GAP,
        STATS_DIS: STATS_DIS, MSG: MSG, DEAD_ZONE: DEAD_ZONE, UNLOCK_TOKENS: UNLOCK_TOKENS, TOKEN_OK: TOKEN_OK,
        TOKEN_SHORT: TOKEN_SHORT, HEX_GOLD: HEX_GOLD, HEX_RED: HEX_RED
    };
})();
