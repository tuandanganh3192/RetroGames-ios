// FILE: src/jsGames/MonsterHunter/MHTeamTab.js
/**
 * MHTeamTab — tab TEAM (TeamTabManager gốc): thẻ "Monsters" (BATTLE TEAM 4 ô + COLLECTION cuộn dọc 4 cột) và thẻ
 * "Encyclopedia" (mọi loài, chưa bắt là bóng đen dấu ?).
 * Ô đội (TeamSlotManager): có quái -> icon Lv. + vòng kẹo, chạm mở MonsterInfoPopup; ô khoá hiện giá gem
 * (teamposunlock 200 / 0 / 0 / 1000), chạm là trả gem mở luôn + "Congrats!" (anh 09/11: KHÔNG tự điền quái nữa — ô trống
 * hiện dấu CỘNG Codex mc_plus, đóng thoại thì vào luôn chế độ chọn quái cho ô đó).
 * Nút X góc trên trái ô có quái (thêm 12/10, anh yêu cầu; gốc không có): chạm là gỡ quái, ô để TRỐNG (không dồn ô).
 * Anh 09/11 "ấn x 1 monster khỏi slot battle team thì các nút x khác cũng mất": đội còn 2 quái, gỡ một thì X của con còn
 * lại tắt theo luật "thành viên cuối không gỡ" -> nay MỌI ô có quái đều có X; chạm X của thành viên cuối chỉ báo
 * "Your team needs at least one monster!" + ô rung (trận cần đội — MHProfile.canRemoveMember giữ nguyên).
 * Collection: quái đã bắt theo id, 4 cột, cắt bằng ClippingNode. Anh 09/11 "mỗi ô ở lưới cho to thêm ra, cách nhau 1 khoảng
 * ít hơn": thẻ x CARD_K (180 x 166 -> 200 x 184), bước DX / DY, lưới vẫn 4 cột cân giữa (mép trái / phải như cũ).
 *
 * CHẾ ĐỘ CHỌN Ô / CHỌN QUÁI (anh 09/11, thay popup SwitchMember — luồng Use / Switch "khó dùng", "ko switch đc position",
 * Encyclopedia + USE thì "2 popup đè lên nhau"), ngay trong tab, không mở popup nào:
 *  - 'fill' (chạm ô TRỐNG có dấu cộng): ô đó sáng vàng nhấp nháy, ô khác tối; thẻ quái CHƯA ở đội sáng, quái đã ở đội tối;
 *    chạm thẻ sáng -> quái bay vào ô.
 *  - 'place' (nút USE ở popup quái chưa ở đội, kể cả từ Encyclopedia: đóng popup, sang thẻ Monsters): mọi ô đã mở nhấp
 *    sáng xanh (ô có quái kèm mũi tên đổi), thẻ khác tối trừ quái đang chọn; chạm ô -> quái vào ô, quái cũ về bộ sưu tập.
 *  - 'swap' (nút SWAP ở popup quái ĐÃ ở đội): ô của nó sáng vàng, các ô đã mở khác nhấp sáng + mũi tên đổi chỗ; chạm ô
 *    -> hai quái đổi chỗ (ô trống = dời sang); hoặc chạm thẻ quái chưa ở đội -> thay chỗ.
 * Dòng chỉ dẫn trên dải mc_dstrip ở chỗ bảng COLLECTION; chạm lại ô đang chọn / phím back / đổi tab = huỷ.
 */
var MHTeamTab = function (lobby, node) {
    this.lobby = lobby;
    this.node = node;
    var mt = MHLayout.find(node, 'MonsterTab'), wt = MHLayout.find(node, 'WikiTab');
    this.mt = mt; this.wt = wt;
    this.team = MHLayout.find(mt, 'teamSection');
    var self = this, sc = lobby.scope;
    // reskin (mockup gen/mc_m2_team): thẻ đá 180 x 166, lưới khít 215 x 200 (Encyclopedia chừa tên dưới thẻ: 290), X góc thẻ
    var smp = MHLayout.find(mt, 'collectionSection/Container/NewMonsterIcon (1)/scaleWrapper/mcCard');
    if (smp && smp._def && smp._def.sl) {
        this.DX = 212; this.DY = 196; this.DYW = 300; this.X_POS = [-86, 72]; this.X_K = 0.55; this.CARD_K = 1.11;
    }
    this.pick = null;
    // thẻ Monsters / Encyclopedia
    sc.on(MHLayout.find(mt, 'tabBehind'), function () { self.showWiki(true); });
    sc.on(MHLayout.find(wt, 'tabBehind (1)'), function () { self.showWiki(false); });
    // 4 ô đội
    this.slots = [];
    for (var i = 0; i < 4; i++) (function (k) {
        var w = MHLayout.find(self.team, k ? 'TeamSlotWrapper (' + k + ')' : 'TeamSlotWrapper');
        var rec = { w: w, icon: MHLayout.find(w, 'NewMonsterIcon'), lock: MHLayout.find(w, 'lockedSlot') };
        rec.slotBg = MHLayout.find(rec.icon, 'teamslot');
        self.slots.push(rec);
        sc.on(rec.icon, function () { self.tapSlot(k); }, { rect: [0, 0, 212, 217] });
        sc.on(rec.lock, function () { self.unlockSlot(k); });
        // nút X đăng ký SAU icon: chỗ chồng nhau (góc ô) chạm vào X trước
        rec.x = self._xBtn(w);
        sc.on(rec.x, function () { self.removeSlot(k); }, { rect: [0, 0, self.X_HIT, self.X_HIT], down: 0.9 });
        // dấu cộng ô trống (Codex gen/fb0911/kit_a), trên nền ô trống teamslot
        rec.plus = MHArt.has && MHArt.has(self.PLUS_SP) ? MHArt.sprite(self.PLUS_SP) : null;
        if (rec.plus) {
            rec.icon.addChild(rec.plus, 50);
            MHLayout.restamp(rec.plus, -0.2);
            rec.plus.setVisible(false);
        }
    })(i);
    this.hint = this._hintStrip(mt);
    // bộ sưu tập: khung cắt theo box gốc của collectionSection, container dời vào trong
    this.col = this._list(MHLayout.find(mt, 'collectionSection'), 'NewMonsterIcon (1)', false);
    this.wiki = this._list(MHLayout.find(wt, 'wikiSection'), 'NewMonsterIcon (1)', true);
    this.wikiOn = false;
    this.drag = {
        began: function (pt) { return self._cur().scroll.began(pt); },
        moved: function (pt) { self._cur().scroll.moved(pt); },
        ended: function (pt, c) { self._cur().scroll.ended(pt, c); }
    };
    this.refresh();
};
MHTeamTab.prototype = {
    COLS: 4, DX: 241, DY: 300, DYW: 300, CARD_K: 1,
    PLUS_SP: 'OfficialSpriteCollection2/mc_plus', SWAP_SP: 'OfficialSpriteCollection2/mc_swap',
    CARD_SL: 'OfficialSpriteCollection2/mc_sh_card', CARD_BD: [0.1, 0.1, 0.08, 0.08], CARD_WH: [180, 166],
    // chế độ chọn: viền sáng (thẻ 9-slice to hơn thẻ GLOW_PAD mỗi bên, nằm SAU thẻ như upgradeGlowEffect gốc) nhấp nháy, lớp
    // tối (thẻ cùng cỡ tô đen DIM_A) phủ TRƯỚC; vàng = ô / quái đang chọn, xanh ngọc = đích chạm được
    GLOW_PAD: 14, GLOW_HOT: '#ffc53dff', GLOW_TGT: '#5ff2e0ff', DIM_A: 150,
    // nút X gỡ quái: tâm cách tâm ô (-84, 84) px (khung frame_team_select 219 x 224 -> mép X chạm hai cạnh khung),
    // hình 0,7 = 55 x 56 px, vùng chạm vuông X_HIT px quanh tâm
    X_SP: 'OfficialSpriteCollection2/btn_cancel', X_POS: [-84, 84], X_K: 0.7, X_HIT: 100,
    _cur: function () { return this.wikiOn ? this.wiki : this.col; },
    /** Nút X của một ô: node rỗng (rect chạm tính từ tâm nút) nằm trên icon và ô khoá của TeamSlotWrapper. */
    _xBtn: function (w) {
        var x = new cc.Node();
        x.setPosition(this.X_POS[0], this.X_POS[1]);
        x.addChild(MHArt.sprite(this.X_SP, [this.X_K, this.X_K]), 0);
        w.addChild(x, 2000);
        MHLayout.restamp(x);
        x.setVisible(false);
        return x;
    },
    /** Dựng khung danh sách: clip theo box gốc (cx, cy, w, h quanh gốc section), mẫu icon ẩn đi. */
    _list: function (sec, sampleName, wiki) {
        var box = sec._hit || [0, 0, 975, 849];
        var cont = MHLayout.find(sec, 'Container'), sample = MHLayout.find(cont, sampleName);
        var bx = box[0] - box[2] / 2, by = box[1] - box[3] / 2;
        var cn = MHLayout.clip(sec, bx, by, box[2], box[3], cont.getLocalZOrder());
        cont.retain();
        cont.removeFromParent(false);
        cn.addChild(cont);
        cont.release();
        sample.setVisible(false);
        ['upperMask', 'lowerMask'].forEach(function (m) { var n = MHLayout.find(sec, m); if (n) n.setVisible(false); });
        var self = this;
        var L = { sec: sec, cont: cont, sample: sample, icons: [], ids: [], wiki: wiki, rows: 0, y0: cont.getPositionY() };
        // hàng cuối (tâm - 150) phải lên tới đáy khung + 20
        L.scroll = new MHLayout.VScroll(cont, function () {
            return Math.max(0, (Math.max(1, L.rows) - 1) * (wiki ? self.DYW : self.DY) + 170 + by - L.y0 - sample.getPositionY());
        }, this.lobby.stage.K);
        L.within = function (pt) {
            var lp = sec.convertToNodeSpace(pt);
            return lp.x >= bx && lp.x <= bx + box[2] && lp.y >= by && lp.y <= by + box[3];
        };
        return L;
    },
    /** Đổ danh sách id vào lưới (tái dùng icon đã dựng). */
    _fill: function (L, ids) {
        var self = this, sc = this.lobby.scope, i;
        L.ids = ids;
        for (i = L.icons.length; i < ids.length; i++) (function (k) {
            var ic = MHLayout.build(L.sample._def);
            L.cont.addChild(ic, L.sample.getLocalZOrder());
            // lưới cân giữa (cột 0 ở -1,5 DX): thẻ to CARD_K, khe hẹp lại, bề ngang cả lưới giữ như cũ
            ic.setPosition((k % self.COLS - (self.COLS - 1) / 2) * self.DX,
                           L.sample.getPositionY() - Math.floor(k / self.COLS) * (L.wiki ? self.DYW : self.DY));
            var sw = MHLayout.find(ic, 'scaleWrapper');
            if (sw && self.CARD_K !== 1) sw.setScale(sw.getScaleX() * self.CARD_K, sw.getScaleY() * self.CARD_K);
            L.icons.push(ic);
            sc.on(ic, function () { self.tapIcon(L, k); }, { rect: [0, 0, self.DX, Math.min(217, self.DY)], within: L.within });
        })(i);
        for (i = 0; i < L.icons.length; i++) {
            var ic = L.icons[i], id = ids[i];
            ic.setVisible(id !== undefined);
            if (id === undefined) continue;
            if (L.wiki) this._wikiIcon(ic, id);
            else MHLobbyPopups.icon(ic, id, { level: true, candy: true, isNew: MHProfile.isNew(id) });
        }
        L.rows = Math.ceil(ids.length / this.COLS);
    },
    _wikiIcon: function (ic, id) {
        var sw = MHLayout.find(ic, 'scaleWrapper'), mon = MHData.monsters[id], caught = MHProfile.isCaught(id);
        MHLobbyPopups.icon(ic, id, { level: false, candy: false });
        var cov = MHLayout.find(sw, 'monsterCover');
        if (cov) {
            cov.setVisible(!caught);
            MHBattlePopups.setSprite(cov, 'PokemonCollection/' + id);
            MHBattlePopups.fitMon(cov, id);
            if (cov._vis) { MHArt.tint(cov._vis, '#111111ff'); cov._vis.setLocalZOrder(-1); }
        }
        var zone = -1, k;
        for (k = 0; k < MHData.cities.length && zone < 0; k++) {
            var c = MHData.cities[k];
            if (c.pkmlist.indexOf(id) >= 0 || (c.hiddenmonsters || []).indexOf(id) >= 0) zone = k;
        }
        var seen = caught || MHProfile.state(id) > 0;
        // đợt 16 (máy v54: 3 dòng "Budlemon / place: / zone 1"): 2 dòng gọn "Budlemon" + "Zone 1" (dòng khu nhỏ hơn)
        MHLayout.setText(MHLayout.find(sw, 'monsterNameText'),
                         seen ? mon.name + '\n<size=85%>' + (zone >= 0 ? 'Zone ' + (zone + 1) : '???') : '???');
    },
    showWiki: function (on) {
        this.wikiOn = on;
        this.mt.setVisible(!on);
        this.wt.setVisible(on);
        if (on) {
            var ids = [], k;
            for (k in MHData.monsters) if (MHData.monsters[k].on) ids.push(+k);
            ids.sort(function (a, b) { return a - b; });
            this._fill(this.wiki, ids);
            this.wiki.scroll.reset();
        }
    },
    refresh: function () {
        var team = MHProfile.team();
        for (var i = 0; i < 4; i++) {
            var r = this.slots[i], open = MHProfile.slotOpen(i), id = team[i];
            r.lock.setVisible(!open);
            r.icon.setVisible(open);
            var up = MHLayout.find(r.lock, 'unlockPrice');
            MHLayout.setText(up, MHRules.slotPrice(i) + ' <sprite=0>');
            if (up && up._txt) up._txt.setTextColor(MHProfile.gems() < MHRules.slotPrice(i) ? MHData.colors.outOfGemTextColor : '#ffffffff');
            var sw = MHLayout.find(r.icon, 'scaleWrapper');
            if (sw) sw.setVisible(open && !!id);
            if (open && id) MHLobbyPopups.icon(r.icon, id, { level: true, candy: true, isNew: false });
            r.x.setVisible(open && !!id);
            if (r.plus) r.plus.setVisible(open && !id);
        }
        this._fill(this.col, MHProfile.caughtList());
        if (this.wikiOn) this.showWiki(true);
        this._paintPick();
    },
    onFocus: function () { this.refresh(); },
    /**
     * Wow 05/11 (MH_FX): vào tab thì nhãn BATTLE TEAM bung, 4 ô đội bung so le, thẻ bộ sưu tập (hàng đầu đang thấy) gợn
     * bung; tỉ lệ cuối giữ nguyên, mọi ô bấm được trước MH_FX.tapMax.
     */
    wow: function () {
        var F = MH_FX, L = MHLayout, cur = this._cur(), i;
        L.popIn(MHLayout.find(this.mt, 'teamSection/battleTeamTextSprite'), F.tab0, { from: 0.4 });
        for (i = 0; i < 4; i++) L.popIn(this.slots[i].w, F.tab0 + 0.03 + i * F.tabStep);
        var icons = [];
        for (i = 0; i < cur.icons.length && icons.length < 12; i++) if (cur.icons[i].isVisible()) icons.push(cur.icons[i]);
        L.stagger(icons, F.tab0 + 0.06, Math.min(0.03, (F.tapMax - F.tab0 - 0.06) / Math.max(1, icons.length)));
    },
    /**
     * TeamTabManager.OnSceneTabFocused (event 3002, sảnh gọi khi trang trượt tới TEAM từ tab khác): cờ 'lvupTut'
     * (runLevelupTutorialFlag, GameEventFlag 3) chưa bật thì tìm quái đủ kẹo lên cấp (CheckLevelupableMonster) và mở
     * tutorial lên cấp chỉ vào nó. Gốc không xét popup hay thẻ Encyclopedia đang mở.
     */
    arrive: function () {
        if (MHProfile.tip('lvupTut')) return;
        var lb = this.lobby, hit = this._levelupable();
        if (hit) MHUpgrade.tutorial(lb, hit.id, hit.node, { onChange: function () { lb.refreshTop(); } });
    },
    /**
     * CheckLevelupableMonster: đội trước (ô theo thứ tự, bỏ ô trống), rồi thẻ bộ sưu tập theo thứ tự lưới — chỉ thẻ đang
     * nằm trong màn (tâm cao hơn đáy màn 3 m, thấp hơn đỉnh 1 m). Quái chưa hết cấp và đủ kẹo; không xét gem.
     */
    _levelupable: function () {
        var team = MHProfile.team(), st = this.lobby.stage, hy = this.lobby.hy, i;
        for (i = 0; i < 4; i++) if (team[i] > 0 && MHProfile.canLevelUp(team[i])) return { id: team[i], node: this.slots[i].icon };
        var L = this.col;
        for (i = 0; i < L.ids.length; i++) {
            var ic = L.icons[i];
            if (!ic || !ic.isVisible()) continue;
            var y = st.convertToNodeSpace(ic.convertToWorldSpace(cc.p(0, 0))).y;
            if (y < -hy + 300 || y > hy - MHLayout.safeTop() - 100) continue;
            if (MHProfile.canLevelUp(L.ids[i])) return { id: L.ids[i], node: ic };
        }
        return null;
    },
    update: function (dt) { this._cur().scroll.update(dt); },
    tapSlot: function (k) {
        var id = MHProfile.team()[k];
        if (!MHProfile.slotOpen(k)) return;
        if (this.pick) { this._pickSlot(k); return; }
        if (!id) { this.startFill(k); return; }
        this._info(id);
    },
    /**
     * Nút X: gỡ quái ô k (ô để trống). Thành viên cuối: X vẫn hiện nhưng chỉ báo + rung ô (MHProfile từ chối). Vẽ lại cả
     * sảnh (ô, chấm NEW, tab khác).
     */
    removeSlot: function (k) {
        this.cancelPick();
        if (!MHProfile.canRemoveMember(k)) {
            if (MHProfile.team()[k]) {
                MHBattlePopups.toast('Your team needs at least one monster!');
                MHLayout.punchScale(this.slots[k].w, 0.12, 0.12, 0.35, 10, 1);
            }
            return;
        }
        MHProfile.removeMember(k);
        MHSound.click();
        this.lobby.refreshTop();
    },
    tapIcon: function (L, k) {
        var id = L.ids[k];
        if (id === undefined) return;
        if (!L.wiki && this.pick) { this._pickMonster(id, L.icons[k]); return; }
        if (L.wiki && !MHProfile.isCaught(id)) { MHBattlePopups.toast('Not caught yet'); return; }
        this._info(id);
    },

    // ------------------------------------------------------------------ chế độ chọn ô / chọn quái (anh 09/11)
    /** Ô trống k: chọn quái ở lưới để điền. */
    startFill: function (k) { this._startPick({ mode: 'fill', slot: k }); },
    /** USE ở popup quái chưa ở đội: chọn ô cho quái id. */
    startPlace: function (id) { this._startPick({ mode: 'place', id: id }); },
    /** SWAP ở popup quái đã ở đội: chọn ô để đổi chỗ (hoặc quái để thay). */
    startSwap: function (id) {
        var k = MHProfile.team().indexOf(id);
        if (k < 0) { this.startPlace(id); return; }
        this._startPick({ mode: 'swap', slot: k, id: id });
    },
    _startPick: function (p) {
        if (this.wikiOn) this.showWiki(false);
        this.pick = p;
        MHSound.click();
        this._paintPick();
        if (this.hint) MHLayout.popIn(this.hint.node, 0, { from: 0.7 });
        // quái đang dùng (place) cuộn vào tầm nhìn
        if (p.mode === 'place') this._scrollTo(p.id);
    },
    cancelPick: function () {
        if (!this.pick) return false;
        this.pick = null;
        this._paintPick();
        return true;
    },
    _pickSlot: function (k) {
        var p = this.pick, team = MHProfile.team(), id = team[k];
        if (p.mode === 'fill') {
            if (k === p.slot || id) { this.cancelPick(); return; }
            p.slot = k;               // chạm ô trống khác: đổi ô đích
            MHSound.click();
            this._paintPick();
            return;
        }
        if (p.mode === 'swap' && k === p.slot) { this.cancelPick(); return; }
        var from = p.mode === 'swap' ? this.slots[p.slot].icon : this._cardOf(p.id);
        this._put(k, p.id, from, p.mode === 'swap' ? p.slot : -1);
    },
    _pickMonster: function (id, card) {
        var p = this.pick, inTeam = MHProfile.team().indexOf(id) >= 0;
        if (p.mode === 'place') {
            if (id === p.id) { this.cancelPick(); return; }
            if (inTeam) this.startSwap(id);
            else this.startPlace(id);
            return;
        }
        if (inTeam) { MHBattlePopups.toast('Already in your team'); return; }
        this._put(p.slot, id, card, -1);
    },
    /**
     * Đặt quái id vào ô k (MHProfile.setMember: quái đang ở ô khác thì hai ô đổi chỗ). Hình quái bay từ node `from` tới ô
     * (cung nhảy 0,35 s), ô bung + chùm sao; swap thì quái ô đích bay ngược về ô cũ (back).
     */
    _put: function (k, id, from, back) {
        var self = this, old = MHProfile.team()[k], st = this.lobby.stage;
        if (!MHProfile.setMember(k, id)) return;
        this.pick = null;
        MHSound.play('sfx_buy_confirm');
        function fly(mid, a, b, then) {
            if (!mid || !a || !b) { if (then) then(); return; }
            var s = MHArt.monster(mid), pa = st.convertToNodeSpace(a.convertToWorldSpace(cc.p(0, 0)));
            var pb = st.convertToNodeSpace(b.convertToWorldSpace(cc.p(0, 0)));
            var sz = MHArt.size('PokemonCollection/' + mid), k0 = s.getScaleX() * Math.min(1, 150 / Math.max(1, sz.w, sz.h));
            s.setScale(k0);
            s.setPosition(pa);
            st.addChild(s, 950);
            s.runAction(cc.sequence(cc.spawn(cc.jumpTo(0.35, pb, 90, 1), cc.sequence(cc.scaleTo(0.17, k0 * 1.25), cc.scaleTo(0.18, k0))),
                                    cc.callFunc(function () { s.removeFromParent(true); if (then) then(); })));
        }
        function hide(i) {
            var w = MHLayout.find(self.slots[i].icon, 'scaleWrapper');
            if (w) w.setVisible(false);
            self.slots[i].x.setVisible(false);
        }
        function land(i) {
            self.lobby.refreshTop();
            MHLayout.popIn(self.slots[i].w, 0, { from: 0.75, over: 1.12 });
            MHLayout.sparkBurst(self.slots[i].icon, 0, 0, 8, 130, 0, { dz: -2 });
        }
        // hồ sơ đã đổi: vẽ lại ngay, ô đích trống trong lúc hình quái bay tới
        this.lobby.refreshTop();
        hide(k);
        fly(id, from, this.slots[k].icon, function () { land(k); });
        if (back >= 0 && old) {
            hide(back);
            fly(old, this.slots[k].icon, this.slots[back].icon, function () { land(back); });
        }
    },
    _cardOf: function (id) {
        var L = this.col, i = L.ids.indexOf(id);
        return i >= 0 ? L.icons[i] : null;
    },
    /** Cuộn bộ sưu tập cho thẻ quái id vào khung (hàng của nó lên hàng thứ hai nếu đang khuất dưới). */
    _scrollTo: function (id) {
        var L = this.col, i = L.ids.indexOf(id);
        if (i < 0 || !L.scroll.set) return;
        var row = Math.floor(i / this.COLS);
        if (row > 1) L.scroll.set(Math.max(0, (row - 1) * this.DY));
    },
    /**
     * Lớp chế độ chọn của một thẻ / ô: 'hot' (viền vàng nhấp nháy), 'tgt' (viền xanh ngọc nhấp nháy), 'dim' (phủ tối), null
     * (thường); swap = mũi tên đổi chỗ Codex mc_swap nhịp giữa thẻ. Viền / lớp tối là chính thẻ mc_sh_card (9-slice) tô màu.
     */
    _mark: function (icon, kind, swap, slot) {
        if (!icon) return;
        var m = icon._pk;
        if (!m) {
            // ô đội: gắn thẳng vào icon (scaleWrapper ẩn khi ô trống); thẻ bộ sưu tập: vào scaleWrapper (to theo CARD_K)
            var sw = (!slot && MHLayout.find(icon, 'scaleWrapper')) || icon, W = this.CARD_WH, P = this.GLOW_PAD;
            m = icon._pk = { sw: sw };
            m.glow = MHArt.sliced(this.CARD_SL, [W[0] + 2 * P, W[1] + 2 * P], this.CARD_BD, 4);
            sw.addChild(m.glow, -900);
            MHLayout.restamp(m.glow, 0.2);
            // quầng mềm cộng sáng sau viền (fx/CFXM2_T_GlowSoft có sẵn trong atlas)
            m.halo = MHLayout.glowSprite(MH_FX.glowSp, null, 330);
            m.halo.setScale(m.halo._k);
            sw.addChild(m.halo, -950);
            MHLayout.restamp(m.halo, 0.25);
            m.dim = MHArt.sliced(this.CARD_SL, W, this.CARD_BD, 4);
            MHArt.tint(m.dim, [0, 0, 0, this.DIM_A]);
            sw.addChild(m.dim, 900);
            MHLayout.restamp(m.dim, -1.5);
            if (MHArt.has && MHArt.has(this.SWAP_SP)) {
                m.swap = MHArt.sprite(this.SWAP_SP);
                m.swap.setPosition(0, 4);
                sw.addChild(m.swap, 950);
                MHLayout.restamp(m.swap, -1.6);
                m.swapS = m.swap.getScaleX();
            }
        }
        var lit = kind === 'hot' || kind === 'tgt', col = kind === 'hot' ? this.GLOW_HOT : this.GLOW_TGT;
        m.glow.stopAllActions();
        m.halo.stopAllActions();
        m.glow.setVisible(lit);
        m.halo.setVisible(lit);
        if (lit) {
            MHArt.tint(m.glow, col);
            MHArt.tint(m.halo, col);
            m.glow.setOpacity(255);
            m.halo.setOpacity(200);
            m.glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 110), cc.fadeTo(0.45, 255))));
            m.halo.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 70), cc.fadeTo(0.45, 200))));
        }
        m.dim.setVisible(kind === 'dim');
        if (m.swap) {
            m.swap.stopAllActions();
            m.swap.setVisible(!!swap);
            m.swap.setScale(m.swapS);
            if (swap) m.swap.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, m.swapS * 1.12), cc.scaleTo(0.45, m.swapS))));
        }
    },
    /** Vẽ trạng thái chọn lên 4 ô + mọi thẻ bộ sưu tập + dòng chỉ dẫn (gọi lại sau mỗi refresh). */
    _paintPick: function () {
        var p = this.pick, team = MHProfile.team(), i;
        for (i = 0; i < 4; i++) {
            var r = this.slots[i], open = MHProfile.slotOpen(i), kind = null, swap = false;
            if (p && open) {
                if (p.mode === 'fill') kind = i === p.slot ? 'hot' : 'dim';
                else if (p.mode === 'place') { kind = 'tgt'; swap = !!team[i]; }
                else { kind = i === p.slot ? 'hot' : 'tgt'; swap = i !== p.slot && !!team[i]; }
            }
            if (p || r.icon._pk) this._mark(r.icon, kind, swap, true);
            if (r.lock && r.lock._vis) MHArt.tint(r.lock._vis, p ? '#6a6a6aff' : '#ffffffff');
            r.x.setVisible(!p && open && !!team[i]);
        }
        var L = this.col;
        for (i = 0; i < L.icons.length; i++) {
            var id = L.ids[i], ic = L.icons[i], k2 = null;
            if (p && id !== undefined) {
                if (p.mode === 'place') k2 = id === p.id ? 'hot' : 'dim';
                else k2 = team.indexOf(id) >= 0 ? 'dim' : null;
            }
            if (p || ic._pk) this._mark(ic, k2);
        }
        if (this.hint) {
            this.hint.node.setVisible(!!p);
            if (p) {
                var nm = p.id ? MHData.monsters[p.id].name : '';
                MHLayout.setText(this.hint.text, p.mode === 'fill' ? 'Tap a monster below to add it to this slot'
                    : p.mode === 'place' ? 'Tap a team slot for ' + nm
                    : 'Tap a slot to swap ' + nm + ', or a monster to replace it');
            }
        }
    },
    /** Dải chỉ dẫn mc_dstrip + chữ trắng viền tối đè lên chỗ bảng COLLECTION (ẩn khi không ở chế độ chọn). */
    _hintStrip: function (mt) {
        if (!MHArt.has || !MHArt.has('OfficialSpriteCollection2/mc_dstrip')) return null;
        var n = new cc.Node(), col = MHLayout.find(mt, 'bg/innerBg/collectionText'), y = 236;
        if (col && col.getParent()) y = mt.convertToNodeSpace(col.getParent().convertToWorldSpace(col.getPosition())).y;
        n.setPosition(0, y);
        n.addChild(MHArt.sliced('OfficialSpriteCollection2/mc_dstrip', [900, 74], [0.08, 0.08, 0.35, 0.35], 4), 0);
        var t = MHLayout.build({ n: 'hintText', box2: [860, 64, 4], ui: 1,
                                tx: { t: '', f: 'NotoSans-Bold SDF', fs: 30, al: 5, c: '#ffffffff', wrap: 1, ol: [0.14, '#14100cff'],
                                      auto: [22, 30] } });
        n.addChild(t, 1);
        mt.addChild(n, 4000);
        MHLayout.restamp(n, -3);
        n.setVisible(false);
        return { node: n, text: t };
    },
    _info: function (id) {
        var self = this;
        this.cancelPick();
        MHLobbyPopups.monsterInfo(this.lobby, id, { onChange: function () { self.lobby.refreshTop(); } });
        this.lobby.refreshTop();
    },
    /**
     * OnLockedSlotClicked: đủ gem thì trừ và mở ngay ("Congrats!" nút "Cool!"), thiếu thì thoại "NOT ENOUGH GEM!". Gốc tự đặt
     * một quái chưa vào đội (GetUnusedMonsterId) — anh 09/11 bỏ: ô mới để TRỐNG có dấu cộng, bấm "Cool!" thì vào luôn chế độ
     * chọn quái cho ô đó.
     */
    unlockSlot: function (k) {
        var price = MHRules.slotPrice(k), self = this;
        if (this.pick) { this.cancelPick(); return; }
        if (MHProfile.gems() < price) { MHLobbyPopups.outOfGem(this.lobby, price, 1); return; }
        var r = MHProfile.unlockSlot(k);
        if (!r.ok) return;
        MHSound.play('sfx_buy_confirm');
        this.lobby.refreshTop();
        MHLayout.popIn(this.slots[k].w, 0, { from: 0.7, over: 1.12 });
        MHBattlePopups.dialog(this.lobby, { text: 'Congrats! Now you can add more member to your team!', ok: 'Cool!', layer: 1,
                                            onOk: function () { self.startFill(k); } });
    }
};
