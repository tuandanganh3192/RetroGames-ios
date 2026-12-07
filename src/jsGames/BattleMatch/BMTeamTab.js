// FILE: src/jsGames/BattleMatch/BMTeamTab.js
/**
 * BMTeamTab — tab TEAM của sảnh Battle Match (bản sao Battle Match 3): TeamTabManager gốc trên bố cục StartScene
 * HorizontalScrollableArea/Container/TeamLayout (sảnh BMLobby._buildTab dựng node rồi gọi new BMTeamTab(lobby, node)), theo mã
 * gốc decompiled/_global:
 *   TeamTabManager                  Init 0x2744B8: horizontalDisBtwMonster = |x thế giới mẫu bộ sưu tập| / 1,5 (InitTabs đặt
 *                                   mọi tab về 0 trước Init, nên tính theo toạ độ tab); khởi tạo ba phần; nghe sự kiện 1
 *                                   (UpdateMonsterList 0x274A10), 4 / 5 (OnStart / OnReleaseSwipeHorizontal: rỗng); chấm đỏ
 *                                   SetupRedDotNoti 0x27497C; cờ 3 chưa bật thì nghe 3002 (OnSceneTabFocused 0x274B18: chỉ
 *                                   ghi curFocusedSceneTab, Init đặt 2). OnWikiTabClicked 0x274B9C, OnMonsterTabClicked 0x274B44.
 *   BattleDeckScrollElement         Init 0x2B5E14: mẫu TeamSlotWrapper + 4 bản sao (ObjectPool.Spawn cùng cha), ô i ở x mẫu +
 *                                   i x (|x mẫu| x 2 / 4) = -384 + 192 i; nghe 5001. UpdateBattleDeck 0x2B636C, OnUpdateMonsterInfo
 *                                   0x2B64D4 (chỉ ô ĐẦU TIÊN đang hiện quái đó).
 *   TeamSlotManager                 Init 0x273E54: tắt lockedSlot, bật icon, TurnOffAllComponent; ô trống -> GetUnusedMonsterId
 *                                   0x274114 (id từ số mục ExtraMonsterInfo - 1 = 85 lùi về 0: đã bắt và chưa trong đội,
 *                                   IsInTeamAlready 0x274344) ghi vào đội (UpdateMyTeamMember), không có thì ẩn icon, bật
 *                                   lockedSlot (OnLockedSlotClicked 0x2744AC rỗng, giá unlockPrice tắt sẵn trong prefab); có
 *                                   quái -> TurnOnPokemonIcon / TurnOnLevel / TurnOnCandy.
 *   MonsterCollectionScrollElement  Init 0x2D920C, SetupMonsterCollection 0x2D93C0 (spaceForEachCard = |x thế giới mẫu| / 1,5,
 *                                   startLocal = vị trí mẫu), UpdateMonsterCollection 0x2D9930 (ba lượt theo id các quái bật:
 *                                   đã bắt; chưa bắt mà token >= số cần summon — đếm = số quái mới cho chấm đỏ; chưa bắt có
 *                                   token), AddMonsterIcon 0x2DA000 (thẻ i ở startLocal + (i % 4 x space, -floor(i / 4) x
 *                                   pkmCardHeight 3,8 m)), InitMonsterIcon 0x2D97D8 (đã bắt trắng, còn lại lockedColor),
 *                                   InitScrollElementHeight 0x2D958C (ContentLength = số hàng x 3,8 m; vùng nhìn 5,45 m),
 *                                   OnUpdateMonsterInfo 0x2D966C (thẻ ĐẦU TIÊN có quái đó), FocusMonsterCard 0x2DA60C.
 *   MonsterTobeCaughtScrollElement  (Encyclopedia) OnFirstTimeOpen 0x2E2B30 (= phần sau của OnWikiTabClicked: mọi quái bật
 *                                   theo id, thẻ k ở mẫu + (k % 4 x horizontalDisBtwMonster, -floor(k / 4) x monsterIconHeight
 *                                   3,8 m), màu trắng / lockedColor, mẫu tắt), NotifyChangeMonsterList 0x2E347C (đã mở rồi thì
 *                                   bật cờ), UpdateMonsterList 0x2E31A8 (chỉ tô lại màu), InitScrollElementHeight 0x2E33D4
 *                                   (vùng nhìn 9,7 m).
 *   TeamTabMonstetrIconClicked      OnTeamTabMonsterIconClicked 0x274C1C: pkmId >= 1 -> MonsterInfoPopupData(id, tầng 0)
 *                                   (ô đội, thẻ bộ sưu tập, thẻ Encyclopedia).
 * Ô quái = BMMonsterPopups.icon (PkmIconManager), popup quái = BMMonsterPopups. Vùng cuộn: BMLayout.VScroll trên Container của
 * collectionSection / wikiSection; gốc che phần ngoài bằng hai tk2dUIMask (upperMask / lowerMask, có BoxCollider nuốt chạm):
 * cocos cắt bằng ClippingNode theo khe giữa hai mặt nạ, thẻ chỉ bấm được và kéo cuộn chỉ bắt đầu trong khe đó (giao với
 * BoxCollider của vùng cuộn).
 * Nạp sau BMMonsterPopups. Sảnh nạp riêng thiếu BMEconomy / BMMonsterPopups / BMRules / BMParks (test sảnh) thì chỉ giữ khung:
 * chấm đỏ tắt, không logic.
 *
 * Giao diện tab (BMLobby): {node, onFocus(), refresh(), drag {began, moved, ended}, update(dt)}; thêm cho tutorial / test:
 * slots (ô đội: {n, icon, lock, k, id}), col / wiki (danh sách: {cards, n, scroll, ...}), cardOf(id), focusCard(id)
 * (FocusMonsterCard), openWiki() / openMonsters() (OnWikiTabClicked / OnMonsterTabClicked), updateMonsterList() (sự kiện 1),
 * focusedTab (curFocusedSceneTab).
 * refresh() (sảnh gọi sau mua / thưởng / onEnter): hồ sơ đổi (đội, trạng thái pokedex, sao, cấp, token) mà chưa có sự kiện 1
 * thì dựng lại IM LẶNG như UpdateMonsterList — lưới an toàn của bản sao (gốc luôn bắn sự kiện 1 khi các số này đổi).
 *
 * Lỗi bản gốc đã SỬA (đánh số chung với BMMonsterPopups):
 *   1. UpdateMonsterList 0x2E31A8 (mở lại Encyclopedia sau khi đội / pokedex đổi) lấy thẻ theo chỉ số id - 1, nhưng thẻ xếp theo
 *      thứ tự các quái BẬT (id 31-37, 41-50, 53-63 tắt): từ id 38 tô nhầm thẻ, tới id 64 (chỉ số 63 >= 58 thẻ) ném
 *      ArgumentOutOfRange giữa chừng. Sửa: tô theo thứ tự quái bật.
 * Giữ y gốc: ô đội tự điền chỉ quét id 85 -> 0 (không bao giờ tự điền id 86); Encyclopedia chỉ tô lại màu (cấp / token / power
 * giữ như lần mở đầu) và cờ cập nhật bật rồi không tắt (mọi lần mở sau đó đều tô lại); thẻ bộ sưu tập chỉ thêm, thẻ thừa tắt
 * đi không bật lại (số thẻ không bao giờ giảm); thẻ báo "LEVEL UP" khi token >= 3 bất kể sao (xem BMMonsterPopups).
 */
var BMTeamTab = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV;
    var COLS = 4;
    var CARD_H = 380;               // TeamTabManager.pkmCardHeight / MonsterTobeCaughtScrollElement.monsterIconHeight 3,8 m
    var VIS_COL = 545, VIS_WIKI = 970;  // tk2dUIScrollableArea.visibleAreaLength (collectionSection / wikiSection)
    // reskin (mockup bm_m_team): bộ sưu tập hàng cách 255 px mockup = 269, khe nhìn 875 (dưới mũi tên lên tới trên mũi tên
    // xuống); Encyclopedia giữ hàng 380 (thẻ còn Power + sao), khe nhìn 1190 trong khung tối mới
    var CARD_H_COL = 269;
    VIS_COL = 875;
    VIS_WIKI = 1190;
    var FOCUS_FROM = 8;             // FocusMonsterCard: thẻ chỉ số > 7 mới cuộn tới hàng (chỉ số / 4 - 1)
    var WHITE = '#ffffffff';
    /**
     * fb0911 việc 7 + 11 (anh 09/11 "Những slot trong battle team: ko ấn x được", "Thao tác use, switch monster lên battle team
     * khó dùng"): CHỌN TẠI CHỖ trên tab Team thay popup kéo thả SwitchMember —
     *   - X góc ô đội (hoặc SWAP trong popup quái đang ở đội) -> CHỌN QUÁI cho ô đó: vòng sáng vàng ôm ô, các thẻ bộ sưu tập
     *     đã bắt mà chưa vào đội nhún nhịp, biển "TAP A MONSTER FOR SLOT N" che biển COLLECTION; chạm thẻ = quái đó vào ô
     *     (quái cũ về bộ sưu tập), chạm ô đội khác = hai ô đổi chỗ, chạm lại X / ô đó / phím back / đổi trang = thôi.
     *   - USE trong popup quái chưa ở đội -> CHỌN Ô: vòng sáng trên mọi ô có quái + biển "TAP A TEAM SLOT FOR <TÊN>"; chạm ô =
     *     quái vào ô đó; chạm thẻ = thôi (mở popup như thường).
     * Lý do: một chạm chọn, một chạm đặt, ngay trên màn đang nhìn (không popup thứ hai, không kéo). Không còn quái nào khác để
     * đổi thì biển báo "NO OTHER MONSTER YET" 1,6 s.
     * fb0911 việc 16 (anh 09/11 duyệt đổi luật đội: "tại sao ko cho x để tắt 1 con khỏi slot" -> phương án 1):
     *   - X góc ô = GỠ quái khỏi đội (removeSlot), ô thành TRỐNG. Đội còn 1 con thì X vẫn hiện, bấm -> biển "TEAM NEEDS 1
     *     MONSTER" 1,6 s + ô nảy (giữ X cho mọi ô cùng một kiểu, chạm là hiểu luật; ẩn X ở con cuối dễ tưởng lỗi).
     *   - BỎ luật tự điền GetUnusedMonsterId (TeamSlotManager.Init) ở mọi lối: ô trống còn quái đã bắt chưa vào đội = ô TRỐNG
     *     dấu cộng (emptySlot, Codex kit_slot), hết quái thì khoá như gốc. Chạm ô trống -> ĐIỀN Ô (fillSlot): ô sáng, các ô
     *     khác tối, thẻ quái chưa ở đội nhún + sáng, quái đã ở đội tối; chạm thẻ sáng = vào ô; chạm lại ô / ô khác / back /
     *     đổi trang = thôi.
     *   - USE khi có ô trống: vòng sáng chỉ trên các ô TRỐNG (gợi ý trước), không có thì trên mọi ô có quái.
     *   - Trận lấy quái theo thứ tự ô bỏ ô trống (BMMatch MatchTeamManager.Init) rồi dàn n con (BMBattleLayer._teamSlots(n))
     *     -> đội ô 1, 3, 5 đứng như đội 3 con liền.
     */
    var PICK_RING = 'OfficialSpriteCollection2/hint_ring';
    var RING_SLOT = 1.3, RING_CARD = 1.62;   // vòng đặc 150 -> ôm ô đội 186 / thẻ bộ sưu tập 236
    var X_HIT = 150;                          // vùng chạm X (cục bộ scaleWrapper 0,625 -> ~94 px)
    var PICK_PULSE = 1.07, PICK_T = 0.42;
    var PICK_TAG = 7311;
    var HINT_W = 640, HINT_H = 86, HINT_FS = 40, HINT_HOLD = 1.6;
    var MSG_PICK_MON = 'TAP A MONSTER FOR SLOT ', MSG_PICK_SLOT = 'TAP A TEAM SLOT FOR ', MSG_NONE = 'NO OTHER MONSTER YET';
    var MSG_MIN = 'TEAM NEEDS 1 MONSTER';     // fb0911 việc 16: đội tối thiểu 1 quái
    var DIM_K = 0.42;                         // việc 16: ô / thẻ không chọn được lúc điền ô = nhân màu 0,42
    var PLUS_BOB = [6, 1.3];                  // việc 16: dấu cộng ô trống nhún 6 px / 1,3 s
    var EMPTY_HIT = [0, 0, 186, 186];         // việc 16: vùng chạm ô trống = hộp ô đội (NewMonsterIcon box)

    function ready() {
        return typeof BMEconomy !== 'undefined' && typeof BMMonsterPopups !== 'undefined' && typeof BMRules !== 'undefined' &&
               typeof BMParks !== 'undefined';
    }
    /** DatabaseCenter.IsMonsterEnable: MonsterData.ON. */
    function enabled(id) { var m = BMData.monsters[id]; return id >= 1 && !!m && m.on === true; }
    /** Gốc toạ độ của node trong toạ độ của tab. */
    function tabPos(tab, node) { return tab.convertToNodeSpace(node.convertToWorldSpace(cc.p(0, 0))); }
    function paint(k, caught) {
        if (k && k.mon) BMParks.util.color(k.mon, caught ? WHITE : BMData.design.colors.lockedColor);
    }

    function Tab(lobby, node) {
        this.lobby = lobby;
        this.node = node;
        this.ok = ready();
        if (!this.ok) {
            lobby.teamDot(0);
            return;
        }
        var self = this, P = BMProfile, sc = lobby.scope, f = function (p) { return L.find(node, p); };
        this.mt = f('MonsterTab');
        this.wt = f('WikiTab');
        this.focusedTab = 2;                                   // curFocusedSceneTab
        this.N = Object.keys(BMData.monsters).length;          // numOfMonsters / số mục ExtraMonsterInfo
        var colSample = f('MonsterTab/collectionSection/Container/NewMonsterIcon (1)');
        this.space = colSample ? Math.abs(tabPos(node, colSample).x) / 1.5 : 0;
        // BattleDeckScrollElement.Init
        this._deck(f('MonsterTab/teamSection'));
        // MonsterCollectionScrollElement.Init: Setup (UpdateMonsterCollection) rồi mới nghe 5001
        this.col = this._list(f('MonsterTab/collectionSection'), 'NewMonsterIcon (1)', VIS_COL, CARD_H_COL);
        var red = this._updateCollection();
        // MonsterTobeCaughtScrollElement.Init: thẻ dựng lần đầu mở Encyclopedia
        this.wiki = this._list(f('WikiTab/wikiSection'), 'NewMonsterIcon (2)', VIS_WIKI, CARD_H);
        this.wiki.first = true;
        this.wiki.flag = false;
        this.wiki.ids = [];
        sc.on(f('MonsterTab/tabBehind'), function () { self.openWiki(); }, { fixed: true });
        sc.on(f('WikiTab/tabBehind (1)'), function () { self.openMonsters(); }, { fixed: true });
        this._pick = null;
        B.on(EV.START_FOCUS, function (d) { if (!d || d.focusedSceneTab !== 1) self.pickEnd(); }, lobby);
        // GameEventCenter (gọi từ người đăng ký sau cùng): 5001 BattleDeck, 5001 Collection, 1 TeamTabManager (4 / 5 rỗng)
        B.on(EV.TEAM_INFO, function (id) { self._deckInfo(id); }, lobby);
        B.on(EV.TEAM_INFO, function (id) { self._colInfo(id); }, lobby);
        B.on(EV.CHANGE_TEAM, function () { self.updateMonsterList(); }, lobby);
        lobby.teamDot(red);
        if (!P.flag(3)) B.on(EV.FOCUSED, function (d) { if (d) self.focusedTab = d.focusedSceneTab; }, lobby);
        // chạm không trúng nút của sảnh: cuộn danh sách đang hiện (chỉ bắt đầu trong khe nhìn)
        this._dl = null;
        this.drag = {
            began: function (pt) {
                var l = self._active();
                self._dl = l && l.inDrag(pt) ? l : null;
                return self._dl ? self._dl.scroll.began(pt) : false;
            },
            moved: function (pt) { if (self._dl) self._dl.scroll.moved(pt); },
            ended: function (pt, cancel) { var l = self._dl; self._dl = null; if (l) l.scroll.ended(pt, cancel); }
        };
        this.sig = this._sig();
    }

    Tab.prototype = {
        /** Sảnh vừa chuyển sang tab này (SetFocus, cùng lúc sự kiện 3001): TeamTabManager không có việc gì. */
        onFocus: function () {},
        /**
         * Wow 05/11 — vào trang Team: 5 ô đội bung so le, rồi các thẻ bộ sưu tập đang thấy (3 hàng đầu) bung lan theo hàng
         * (chỉ tỉ lệ: chỗ thẻ / vùng chạm giữ nguyên). list = nơi ghi node cho lobby.introSnap (vào sảnh thẳng trang Team).
         */
        intro: function (t0, list) {
            var F = L.fx, i, lst = this.col, cards = lst ? lst.cards : [], n = lst ? lst.n : 0;
            t0 = t0 || 0;
            for (i = 0; i < (this.slots || []).length; i++) F.pop(this.slots[i].n, t0 + i * BM_FX.STEP, null, list);
            // fb0911 việc 5 (anh 09/11 "chỉ thấy 2 hàng đầu có action xuất hiện, hàng 3 trở xuống hiện sẵn"): gốc chỉ bung 9 thẻ
            // đầu theo lưới 3 cột (bộ sưu tập 4 cột) -> MỌI hàng đang nằm trong khe nhìn (theo vị trí cuộn) bung lan chéo hàng +
            // cột; hàng ngoài khe không bung (cuộn tới là thấy sẵn, không nháy)
            var s = lst && lst.scroll ? lst.scroll.pos() : 0, h = lst ? lst.h : 1;
            var r0 = Math.max(0, Math.floor(s / h)), r1 = Math.floor((s + (lst ? lst.vis : 0)) / h);
            for (i = 0; i < n; i++) {
                var r = Math.floor(i / COLS), c = i % COLS;
                if (r < r0 || r > r1 || !cards[i] || !cards[i].isVisible()) continue;
                F.pop(cards[i], t0 + 0.2 + (r - r0 + c) * 0.05, { from: 0.4 }, list);
            }
        },
        /** Lưới an toàn (xem đầu file): hồ sơ đổi mà chưa có sự kiện 1 thì dựng lại im lặng. */
        refresh: function () {
            if (!this.ok || this._sig() === this.sig) return;
            var self = this;
            L.quiet(function () { self.updateMonsterList(); });
        },
        update: function (dt) {
            if (!this.ok) return;
            this.col.scroll.update(dt);
            this.wiki.scroll.update(dt);
        },

        // -------------------------------------------------------------- BattleDeckScrollElement / TeamSlotManager
        _deck: function (team) {
            var self = this, sc = this.lobby.scope, MAX = BMProfile.MAX_TEAM, s0 = team ? L.find(team, 'TeamSlotWrapper') : null, i;
            this.slots = [];
            if (!s0) return;
            var x0 = tabPos(this.node, s0).x, step = (Math.abs(x0) + Math.abs(x0)) / (MAX - 1);
            for (i = 0; i < MAX; i++) {
                var w = s0;
                if (i) {
                    w = L.build(s0._def, {});
                    team.addChild(w, L.zOrder(s0._def));
                    L.restamp(w);
                }
                w.setPosition(s0.getPositionX() + step * i, s0.getPositionY());
                var r = { i: i, n: w, icon: L.find(w, 'NewMonsterIcon'), lock: L.find(w, 'lockedSlot'), id: 0,
                          empty: L.find(w, 'emptySlot') };
                r.k = BMMonsterPopups.icon.parts(r.icon);
                this.slots.push(r);
                var plus = r.empty ? L.find(r.empty, 'plus') : null;
                if (plus && !plus._bob) { plus._bob = 1; L.fx.bob(plus, 0, PLUS_BOB[0], PLUS_BOB[1]); }
                (function (r) {
                    sc.on(r.icon, function () { self._tapSlot(r); }, { fixed: true });
                    if (r.empty) sc.on(r.empty, function () { self._tapSlot(r); }, { fixed: true, rect: EMPTY_HIT });
                    sc.on(r.lock, function () {}, { fixed: true });
                    // fb0911 việc 7 / 16: X góc ô (đăng ký SAU icon = xét trước) -> gỡ quái khỏi ô
                    if (r.k && r.k.x) sc.on(r.k.x, function () { self._tapX(r); }, { fixed: true, rect: [0, 0, X_HIT, X_HIT] });
                })(r);
            }
            this.updateBattleDeck(BMProfile.team());
        },
        /** UpdateBattleDeck 0x2B636C: TeamSlotManager.Init(i, đội[i]) từng ô. */
        updateBattleDeck: function (team) {
            for (var i = 0; i < this.slots.length; i++) this._slot(this.slots[i], i, team[i]);
        },
        /** TeamSlotManager.Init 0x273E54. */
        _slot: function (r, i, id) {
            var I = BMMonsterPopups.icon;
            r.id = id >= 1 ? id : 0;
            if (r.lock) r.lock.setVisible(false);
            if (r.empty) r.empty.setVisible(false);
            if (r.icon) r.icon.setVisible(true);
            if (r.k) I.off(r.k);
            if (!(id >= 1)) {
                // fb0911 việc 16: KHÔNG tự điền (gốc: GetUnusedMonsterId vào ô + ghi hồ sơ). Còn quái đã bắt chưa vào đội -> ô
                // trống dấu cộng (chạm = điền), hết -> khoá như gốc
                if (r.icon) r.icon.setVisible(false);
                if (r.empty && this._unused() >= 1) r.empty.setVisible(true);
                else if (r.lock) r.lock.setVisible(true);
                return;
            }
            if (!r.k) return;
            I.mon(r.k, r.id);
            I.level(r.k, r.id);
            I.candy(r.k);
        },
        /**
         * GetUnusedMonsterId 0x274114: id từ số mục ExtraMonsterInfo - 1 lùi về 0, đã bắt và chưa trong đội (đọc đội mới nhất).
         * fb0911 việc 16: chỉ còn dùng để biết ô trống mở (dấu cộng) hay khoá — không điền.
         */
        _unused: function () {
            var P = BMProfile, team = P.team();
            for (var id = this.N - 1; id >= 0; id--) if (P.isCaught(id) && team.indexOf(id) < 0) return id;
            return -1;
        },
        /** BattleDeckScrollElement.OnUpdateMonsterInfo 0x2B64D4: ô đầu tiên đang hiện quái đó -> TeamSlotManager.Init lại. */
        _deckInfo: function (id) {
            for (var i = 0; i < this.slots.length; i++) {
                var r = this.slots[i];
                if (r.k && r.k.id === id) { this._slot(r, i, id); return; }
            }
        },
        /** OnTeamTabMonsterIconClicked 0x274C1C. */
        _tapIcon: function (k) {
            if (!k || !(k.id >= 1)) return;
            BMMonsterPopups.info(this.lobby, k.id, { layer: 0 });
        },

        // -------------------------------------------------------------- danh sách cuộn (bộ sưu tập / Encyclopedia)
        /** Danh sách trên một vùng cuộn: khe nhìn giữa hai mặt nạ (toạ độ section), khung cắt, VScroll, mẫu thẻ. */
        _list: function (sec, sampleName, vis, ch) {
            var cont = sec ? L.find(sec, 'Container') : null, sample = cont ? L.find(cont, sampleName) : null;
            var up = sec ? L.find(sec, 'upperMask') : null, lo = sec ? L.find(sec, 'lowerMask') : null;
            var um = up && up._def.mask, lm = lo && lo._def.mask;
            var w = um ? um[0] : 0, top = um ? up.getPositionY() - um[1] / 2 : 0, bot = lm ? lo.getPositionY() + lm[1] / 2 : 0;
            var box = sec && sec._hit ? sec._hit : [0, 0, 0, 0];
            var lst = { sec: sec, cont: cont, sample: sample, cards: [], n: 0, vis: vis, h: ch,
                        sx: sample ? sample.getPositionX() : 0, sy: sample ? sample.getPositionY() : 0,
                        win: [-w / 2, bot, w, top - bot] };
            function inWin(q) { return q.x >= -w / 2 && q.x <= w / 2 && q.y >= bot && q.y <= top; }
            /** Thẻ bấm được khi điểm chạm nằm trong khe nhìn (ngoài khe là mặt nạ nuốt chạm). */
            lst.within = function (pt) { return !!sec && inWin(sec.convertToNodeSpace(pt)); };
            /** Kéo cuộn: trong BoxCollider của vùng cuộn và trong khe nhìn. */
            lst.inDrag = function (pt) {
                if (!sec) return false;
                var q = sec.convertToNodeSpace(pt);
                return inWin(q) && Math.abs(q.x - box[0]) <= box[2] / 2 && Math.abs(q.y - box[1]) <= box[3] / 2;
            };
            // khung cắt (cocos giả của test không có ClippingNode: bỏ qua)
            if (cont && w > 0 && typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
                var cn = L.clip(sec, -w / 2, bot, w, top - bot, L.zOrder(cont._def));
                cont.retain();
                cont.removeFromParent(false);
                cn.addChild(cont);
                cont.release();
                lst.clip = cn;
            }
            lst.scroll = new L.VScroll(cont || new cc.Node(), function () { return Math.ceil(lst.n / COLS) * lst.h - vis; },
                                       this.lobby.stage && this.lobby.stage.K);
            return lst;
        },
        /** Thẻ thứ i (AddMonsterIcon 0x2DA000 / Instantiate của Encyclopedia): bản sao mẫu, bật, đặt theo lưới, bấm mở MonsterInfo. */
        _card: function (lst, i) {
            if (lst.cards[i]) return lst.cards[i];
            var self = this, c = L.build(lst.sample._def, {});
            lst.cont.addChild(c, L.zOrder(lst.sample._def));
            L.restamp(c);
            c.setVisible(true);
            c.setPosition(lst.sx + (i % COLS) * this.space, lst.sy - Math.floor(i / COLS) * lst.h);
            var k = BMMonsterPopups.icon.parts(c);
            this.lobby.scope.on(c, function () { self._tapCard(k); }, { within: lst.within });
            lst.cards.push(c);
            return c;
        },
        /** InitMonsterIcon 0x2D97D8 (cũng là thân vòng OnFirstTimeOpen): ô quái đủ phần + màu theo đã bắt. */
        _initCard: function (c, id, caught) {
            var k = BMMonsterPopups.icon.init(c, id);
            paint(k, caught);
            return k;
        },
        /** UpdateMonsterCollection 0x2D9930: trả số quái mới (chưa bắt, đủ token summon). */
        _updateCollection: function () {
            var lst = this.col, P = BMProfile, E = BMEconomy, seen = {}, n = 0, red = 0, id, i, self = this;
            if (!lst.sample) return 0;
            function put(id, caught) {
                self._initCard(self._card(lst, n), id, caught);
                seen[id] = true;
                n++;
            }
            for (id = 1; id <= this.N; id++) if (enabled(id) && P.isCaught(id)) put(id, true);
            for (id = 1; id <= this.N; id++) {
                if (enabled(id) && !seen[id] && E.unlockTokens(id) <= P.tokens(id)) { put(id, false); red++; }
            }
            for (id = 1; id <= this.N; id++) if (enabled(id) && !seen[id] && P.tokens(id) > 0) put(id, false);
            lst.sample.setVisible(false);
            for (i = n; i < lst.cards.length; i++) lst.cards[i].setVisible(false);
            lst.n = n;                          // InitScrollElementHeight: ContentLength = số hàng x 3,8 m
            return red;
        },
        /** MonsterCollectionScrollElement.OnUpdateMonsterInfo 0x2D966C: thẻ đầu tiên mang id đó -> InitMonsterIcon lại. */
        _colInfo: function (id) {
            var cards = this.col.cards;
            for (var i = 0; i < cards.length; i++) {
                if (cards[i]._pk && cards[i]._pk.id === id) { this._initCard(cards[i], id, BMProfile.isCaught(id)); return; }
            }
        },
        /** TeamTabManager.UpdateMonsterList 0x274A10 (sự kiện 1): đội, bộ sưu tập, báo Encyclopedia, chấm đỏ. */
        updateMonsterList: function () {
            if (!this.ok) return;
            this.updateBattleDeck(BMProfile.team());
            var red = this._updateCollection();
            if (!this.wiki.first) this.wiki.flag = true;        // NotifyChangeMonsterList 0x2E347C
            this.lobby.teamDot(red);
            this.sig = this._sig();
        },

        // -------------------------------------------------------------- hai thẻ Monsters / Encyclopedia
        /** OnWikiTabClicked 0x274B9C. */
        openWiki: function () {
            if (!this.ok) return;
            this.pickEnd();
            var w = this.wiki, P = BMProfile, id, k;
            if (this.mt) this.mt.setVisible(false);
            if (this.wt) this.wt.setVisible(true);
            // UpdateMonsterList 0x2E31A8 (SỬA 1: theo thứ tự quái bật); cờ không tắt lại như gốc
            if (w.flag) for (k = 0; k < w.ids.length; k++) paint(w.cards[k] && w.cards[k]._pk, P.isCaught(w.ids[k]));
            if (!w.first || !w.sample) return;
            w.first = false;
            for (id = 1; id <= this.N; id++) {
                if (!enabled(id)) continue;
                this._initCard(this._card(w, w.ids.length), id, P.isCaught(id));
                w.ids.push(id);
            }
            w.sample.setVisible(false);
            w.n = w.ids.length;                 // InitScrollElementHeight 0x2E33D4
        },
        /** OnMonsterTabClicked 0x274B44. */
        openMonsters: function () {
            if (!this.ok) return;
            if (this.mt) this.mt.setVisible(true);
            if (this.wt) this.wt.setVisible(false);
        },
        _active: function () {
            if (this.wt && this.wt.isVisible()) return this.wiki;
            return this.mt && this.mt.isVisible() ? this.col : null;
        },

        // -------------------------------------------------------------- chọn tại chỗ (fb0911 việc 7 + 11, xem đầu file)
        /** Đang chọn: {slot: ô đang chọn quái (-1 = đang chọn ô), id: quái đang chọn ô (0 = đang chọn quái)} hoặc null. */
        picking: function () { return this._pick; },
        /** Thẻ bộ sưu tập của quái đã bắt chưa ở đội (ứng viên đổi vào ô). */
        _candidates: function () {
            var P = BMProfile, team = P.team(), lst = this.col, out = [];
            for (var i = 0; lst && i < lst.n; i++) {
                var k = lst.cards[i]._pk;
                if (k && k.id >= 1 && P.isCaught(k.id) && team.indexOf(k.id) < 0) out.push(lst.cards[i]);
            }
            return out;
        },
        /** fb0911 việc 16: X góc ô = gỡ quái khỏi đội; con cuối -> biển "TEAM NEEDS 1 MONSTER". */
        _tapX: function (r) {
            if (!(r.id >= 1)) return;
            this.pickEnd();
            if (!this.removeSlot(r.i)) {
                this._hint(MSG_MIN, HINT_HOLD);
                L.punchScale(r.n, 0.12, 0.12, 0.3, 8, 1);
            }
        },
        /** Gỡ quái ô i (quái về bộ sưu tập, ô trống dấu cộng); đội chỉ còn 1 con thì không gỡ (false). */
        removeSlot: function (i) {
            var r = this.slots[i], P = BMProfile;
            if (!r || !(r.id >= 1) || !(P.teamCount() > 1)) return false;
            P.updateTeam(i, 0);
            B.trigger(EV.CHANGE_TEAM);                 // updateMonsterList -> ô thành trống, bộ sưu tập cập nhật
            L.fx.pop(r.n, 0.02);
            return true;
        },
        /**
         * fb0911 việc 16: điền ô trống i (chạm ô dấu cộng): ô sáng, ô khác + thẻ quái đã ở đội tối, thẻ quái chưa ở đội nhún.
         * Không còn quái nào -> biển "NO OTHER MONSTER YET".
         */
        fillSlot: function (i) {
            var r = this.slots[i], lst = this.col, j;
            if (!r || r.id >= 1) return false;
            this.pickEnd();
            var cands = this._candidates();
            if (!cands.length) {
                this._hint(MSG_NONE, HINT_HOLD);
                L.punchScale(r.n, 0.12, 0.12, 0.3, 8, 1);
                return false;
            }
            var dim = [];
            for (j = 0; j < this.slots.length; j++) if (j !== i && this.slots[j].n) dim.push(this.slots[j].n);
            for (j = 0; lst && j < lst.n; j++) if (cands.indexOf(lst.cards[j]) < 0) dim.push(lst.cards[j]);
            this._pick = { slot: i, id: 0, fill: true, rings: [this._ring(r.n, RING_SLOT)], pulse: cands, dim: dim };
            for (j = 0; j < cands.length; j++) this._pulse(cands[j], true);
            for (j = 0; j < dim.length; j++) this._dim(dim[j], true);
            this._hint(MSG_PICK_MON + (i + 1));
            return true;
        },
        /**
         * Tối / trả màu cả cây node (nhân màu từng hình / chữ, giữ màu gốc ở _dimC). Bỏ qua khung 9-slice (setCapInsets:
         * setColor trên Scale9Sprite không tin được trên JSB — BMArt đầu file); thẻ / ô đội không có khung 9-slice.
         */
        _dim: function (node, on) {
            var st = [node], n, ch, i;
            while (st.length) {
                n = st.pop();
                if (!n) continue;
                if (n !== node && n.setColor && n.getColor && !n.setCapInsets) {
                    if (on && n._dimC === undefined) {
                        var c = n.getColor();
                        n._dimC = c;
                        n.setColor(cc.color(Math.round(c.r * DIM_K), Math.round(c.g * DIM_K), Math.round(c.b * DIM_K)));
                    } else if (!on && n._dimC !== undefined) {
                        n.setColor(n._dimC);
                        n._dimC = undefined;
                    }
                }
                ch = n.getChildren ? n.getChildren() : [];
                for (i = 0; i < ch.length; i++) st.push(ch[i]);
            }
        },
        /** Chọn quái cho ô i (X / SWAP). Trả false khi không có quái nào khác (biển báo). */
        pickFor: function (i) {
            var r = this.slots[i];
            if (!r || !(r.id >= 1)) return false;
            this.pickEnd();
            var cands = this._candidates();
            if (!cands.length) {
                this._hint(MSG_NONE, HINT_HOLD);
                L.punchScale(r.n, 0.12, 0.12, 0.3, 8, 1);
                return false;
            }
            this._pick = { slot: i, id: 0, rings: [], pulse: cands };
            this._pick.rings.push(this._ring(r.n, RING_SLOT));
            for (var j = 0; j < cands.length; j++) this._pulse(cands[j], true);
            this._hint(MSG_PICK_MON + (i + 1));
            return true;
        },
        /** Chọn ô cho quái id chưa ở đội (USE): vòng sáng trên mọi ô có quái. */
        pickSlotFor: function (id) {
            var P = BMProfile;
            if (!(id >= 1) || !P.isCaught(id) || P.team().indexOf(id) >= 0) return false;
            this.pickEnd();
            this._pick = { slot: -1, id: id, rings: [], pulse: [] };
            // fb0911 việc 16: có ô trống (dấu cộng) -> gợi ý các ô trống trước; không có -> mọi ô có quái
            var i, r, open = [];
            for (i = 0; i < this.slots.length; i++) if (!(this.slots[i].id >= 1) && L.shown(this.slots[i].empty)) open.push(this.slots[i]);
            for (i = 0; i < this.slots.length; i++) {
                r = this.slots[i];
                if (open.length ? open.indexOf(r) >= 0 : r.id >= 1) {
                    this._pick.rings.push(this._ring(r.n, RING_SLOT));
                    this._pulse(r.n, true);
                    this._pick.pulse.push(r.n);
                }
            }
            var c = this.cardOf(id);
            if (c) this._pick.rings.push(this._ring(c, RING_CARD));
            var m = BMData.monsters[id];
            this._hint(MSG_PICK_SLOT + (m ? String(m.name).toUpperCase() : ''));
            return true;
        },
        /** Thôi chọn: gỡ vòng, dừng nhún, ẩn biển. */
        pickEnd: function () {
            var pk = this._pick, i;
            this._pick = null;
            if (pk) {
                for (i = 0; i < pk.rings.length; i++) if (pk.rings[i]) pk.rings[i].removeFromParent();
                for (i = 0; i < pk.pulse.length; i++) this._pulse(pk.pulse[i], false);
                for (i = 0; pk.dim && i < pk.dim.length; i++) this._dim(pk.dim[i], false);
            }
            if (this._hintNode && !this._hintHold) this._hintNode.setVisible(false);
        },
        /** Ghi đội + sự kiện 1 (như SwitchMember save), ô vừa đổi bung. */
        _place: function (slots) {
            this.pickEnd();
            var P = BMProfile, i;
            for (i = 0; i < slots.length; i++) P.updateTeam(slots[i][0], slots[i][1]);
            B.trigger(EV.CHANGE_TEAM);
            for (i = 0; i < slots.length; i++) {
                var r = this.slots[slots[i][0]];
                if (r) { L.fx.pop(r.n, 0.02 + i * 0.06); L.fx.burst(r.n, 0, 0, 80, { n: 8, r: 120, s: 36 }); }
            }
            if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play('sfx_catch');
        },
        /** Chạm ô đội: đang chọn ô -> đặt quái; đang chọn quái cho ô khác -> đổi chỗ hai ô; chính ô đó -> thôi. */
        _tapSlot: function (r) {
            var pk = this._pick;
            if (pk && pk.id >= 1) { this._place([[r.i, pk.id]]); return; }
            // fb0911 việc 16: ô trống -> điền ô (chạm lại chính nó = thôi)
            if (!(r.id >= 1)) {
                if (pk && pk.slot === r.i) { this.pickEnd(); return; }
                this.fillSlot(r.i);
                return;
            }
            if (pk && pk.slot >= 0) {
                if (pk.fill || pk.slot === r.i) { this.pickEnd(); return; }
                var a = this.slots[pk.slot];
                this._place([[r.i, a.id], [a.i, r.id]]);
                return;
            }
            this._tapIcon(r.k);
        },
        /** Chạm thẻ: đang chọn quái cho ô -> ứng viên vào ô (quái đã ở đội: đổi chỗ, chưa bắt: lắc); đang chọn ô -> thôi. */
        _tapCard: function (k) {
            var pk = this._pick, P = BMProfile;
            if (pk && pk.slot >= 0 && k && k.id >= 1) {
                var team = P.team(), j = team.indexOf(k.id);
                if (j === pk.slot) { this.pickEnd(); return; }
                if (pk.fill && j >= 0) { L.punchScale(k.node, 0.1, 0.1, 0.25, 8, 1); return; }   // việc 16: quái đã ở đội (tối)
                if (j >= 0) { this._place([[pk.slot, k.id], [j, team[pk.slot]]]); return; }
                if (P.isCaught(k.id)) { this._place([[pk.slot, k.id]]); return; }
                L.punchScale(k.node, 0.1, 0.1, 0.25, 8, 1);
                return;
            }
            if (pk) this.pickEnd();
            this._tapIcon(k);
        },
        /** Vòng sáng vàng (tờ Codex kit_hint) ôm node, thở độ mờ. */
        _ring: function (node, k) {
            if (typeof BMArt === 'undefined' || !BMArt.sprite) return null;
            var s = BMArt.sprite(PICK_RING);
            if (!s || !s.setScale) return null;
            s.setScale(s.getScaleX() * k, s.getScaleY() * k);
            node.addChild(s, 60);
            L.restamp(s, -0.4);
            s.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(PICK_T, 140), cc.fadeTo(PICK_T, 255))));
            return s;
        },
        /** Nhún tỉ lệ nhịp (scaleTo tuyệt đối quanh tỉ lệ gốc) / trả về. */
        _pulse: function (node, on) {
            if (!node) return;
            if (node._pickS === undefined) node._pickS = node.getScaleX();
            var s0 = node._pickS;
            node.stopActionByTag(PICK_TAG);
            if (!on) { node.setScale(s0); return; }
            var a = cc.repeatForever(cc.sequence(cc.scaleTo(PICK_T, s0 * PICK_PULSE), cc.scaleTo(PICK_T, s0)));
            a.setTag(PICK_TAG);
            node.runAction(a);
        },
        /** Biển chữ trắng trên bảng teal tối (tờ Codex kit_pause ps_plate) che biển COLLECTION; hold > 0 = tự ẩn sau hold giây. */
        _hint: function (t, hold) {
            if (!this._hintNode) {
                var plate = this.mt ? L.find(this.mt, 'bg/innerBg/plate') : null;
                if (!plate || typeof BMArt === 'undefined' || !BMArt.sliced) return;
                var h = new cc.Node(), q = this.mt.convertToNodeSpace(plate.convertToWorldSpace(cc.p(0, 0)));
                h.setPosition(q.x, q.y);
                h.addChild(BMArt.sliced('OfficialSpriteCollection2/ps_plate', [HINT_W, HINT_H], [0.12, 0.12, 0, 0], 4), 0);
                h._t = BMArt.text({ t: '', f: 'LilitaOne SDF', fs: HINT_FS, al: 5, c: WHITE }, [HINT_W - 60, HINT_H, 4]);
                h.addChild(h._t, 1);
                this.mt.addChild(h, 200);
                L.restamp(h, -1.5);
                this._hintNode = h;
            }
            var self = this, n = this._hintNode;
            n._t.setText(t);
            n.setVisible(true);
            n.stopActionByTag(PICK_TAG);
            this._hintHold = false;
            L.fx.pop(n, 0);
            if (hold > 0) {
                this._hintHold = true;
                var a = cc.sequence(cc.delayTime(hold), cc.callFunc(function () {
                    self._hintHold = false;
                    if (!self._pick && self._hintNode) self._hintNode.setVisible(false);
                }));
                a.setTag(PICK_TAG);
                n.runAction(a);
            }
        },

        // -------------------------------------------------------------- cho tutorial / test
        /** Thẻ bộ sưu tập đang hiện quái id (null nếu không có). */
        cardOf: function (id) {
            var lst = this.col;
            if (!lst) return null;
            for (var i = 0; i < lst.n; i++) if (lst.cards[i]._pk && lst.cards[i]._pk.id === id) return lst.cards[i];
            return null;
        },
        /**
         * FocusMonsterCard 0x2DA60C: thẻ đầu tiên mang id (null nếu không có); chỉ số > 7 thì Container về vị trí gốc + (chỉ số / 4
         * - 1) hàng, không thì về vị trí gốc (đặt thẳng, không tween).
         */
        focusCard: function (id) {
            var lst = this.col, i;
            if (!lst) return null;
            for (i = 0; i < lst.cards.length; i++) if (lst.cards[i]._pk && lst.cards[i]._pk.id === id) break;
            if (i >= lst.cards.length) return null;
            lst.scroll.reset();
            if (i >= FOCUS_FROM) lst.scroll.set((Math.floor(i / COLS) - 1) * lst.h);
            return lst.cards[i];
        },
        /** Chữ ký hồ sơ mà tab hiển thị (đội + từng quái bật: pokedex, sao, cấp, token). */
        _sig: function () {
            var P = BMProfile, s = P.team().join(','), id;
            for (id = 1; id <= this.N; id++) {
                if (enabled(id)) s += '|' + P.dexState(id) + ',' + P.star(id) + ',' + P.level(id) + ',' + P.tokens(id);
            }
            return s;
        }
    };
    return Tab;
})();
