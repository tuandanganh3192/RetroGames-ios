// FILE: src/jsGames/MonsterHunter/MHLobbyPopups.js
/**
 * MHLobbyPopups — popup ngoài sảnh (và dùng chung với trận) của Monster Catch, dựng từ prefab gốc:
 *   zoneInfo(host, zone)        ZoneInfoPopup: đảo + boss, quái hoang (12 ô), item + "No cooldown", START / UNLOCK
 *   buyItem(host, k, cb, layer) BuyItemPopup: 4 thẻ video (+1 Meteor / Storm / Freezer, LUCKY BOX) - đợt 13
 *   buyGem(host, missing)       BuyGemPopup: "Missing N gems!" + tấm FREE GEMS (video) - đợt 13
 *   monsterInfo(host, id, o)    MonsterInfoPopup: hạng/hệ/cấp/kẹo, skill, EVOLVE / LEVEL UP (-> MHUpgrade), Use/Switch
 *   switchMember(host, id, cb)  SwitchMemberPopup: chọn ô đội cho quái
 *   freeGem(host, o)            gem free qua video (đảo gem: thoại mời trước; thẻ Shop: xem ngay) + thoại SUCCESS
 *   outOfGem(host, need, layer) thiếu gem ở sảnh: thoại "NOT ENOUGH GEM!..." OK -> Shop mục gem
 *   infoHead / levelLine / upgradeText / priceText / elementDetail (hộp "Weak against") dùng chung với BuyMonsterPopup
 * ĐỢT 13 (anh 09/11/2026, PHAN_TICH_IAP_SANG_ADS.md mục ANH CHỐT): IAP giả purchase() (cộng hàng + toast "Purchase successful!")
 *   BỎ. Mọi món đổi bằng video thưởng theo hạn mức MHAdShop: watchFor(host, key, o) luồng video chung; adWidget() nút video +
 *   chip n/N TODAY 4 trạng thái; adCard() thẻ item video dựng từ mẫu itemShopItem của Shop; adDock() khay FREE GEMS / tim.
 * host = {stage, input, hy, pushPopup?, refreshTop?} (MHLobby hoặc MHBattleLayer).
 */
var MHLobbyPopups = (function () {
    var B = MHBattlePopups;
    var RIBBON = { 2: 'frame_B', 3: 'frame_A', 4: 'frame_A', 5: 'frame_S', 6: 'frame_S' };
    var LOCKED = '#717171ff', PUNCH_TAG = 7311;

    function tierColor(t) { return MHData.colors[B.TIER_COL[t]] || '#325687ff'; }
    function usd(sku) { var v = MHData.skuUsd[sku] || 0; return '$' + v.toFixed(2); }
    function open(host, key, o) {
        var p = new MHLayout.Popup(host, key, o);
        if (host.pushPopup) host.pushPopup(p);
        return p;
    }
    function refreshTop(host) { if (host && host.refreshTop) host.refreshTop(); }

    var PACK_FLY = [9, 11, 13, 15, 18, 20];   // GemBarIncrementEffect.packToNumOfFlying: số viên bay theo gói gem

    // ------------------------------------------------------------------ ĐỢT 13: video thưởng thay IAP
    var S2 = 'OfficialSpriteCollection2/', WT = '#ffffffff', INK = '#0b3a36ff', GOLD_INK = '#5a2a00ff';
    var AD_LABEL = { out: { bundle: 'NEXT OFFER' }, noad: 'NO VIDEO' };
    var STAMP_BD = [0.1, 0.1, 0.25, 0.25];      // 9-slice tấm tem mc_stamp (góc bo ~ 10 % ngang / 25 % dọc ảnh nguồn)
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function mmss(ms) { var s = Math.ceil(ms / 1000); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); }
    function lab(t, fs, o) {
        o = o || {};
        return MHArt.label(t, fs, { font: 'Lilita', c: o.c || WT, ol: [o.olw || 0.16, o.oc || INK], box: o.box || null });
    }
    /** Chip "n/N TODAY" rộng cw (cao 38): chip tối viền vàng mc_chip + huy hiệu video tròn mc_vbadge + chữ. {node, text}. */
    function todayChip(cw) {
        var chip = new cc.Node(), ch = 38;
        chip.addChild(MHArt.sliced(S2 + 'mc_chip', [cw, ch], [0.22, 0.22, 0.3, 0.3], 4), 0);
        var vb = MHArt.sprite(S2 + 'mc_vbadge'), vk = 28 / Math.max(1, MHArt.size(S2 + 'mc_vbadge').h);
        vb.setScale(vb.getScaleX() * vk, vb.getScaleY() * vk);
        vb.setPosition(-cw / 2 + 24, 0);
        chip.addChild(vb, 1);
        var t = lab('0/0 TODAY', 22, { box: [cw - 50, ch, 4], olw: 0.14 });
        t.setPosition(14, 0);
        chip.addChild(t, 1);
        return { node: chip, text: t };
    }
    /** Trạng thái hiển thị của khoá: MHAdShop.state + 'noad' khi sẵn sàng mà không có video (MHBattlePopups.adReady). */
    function adState(key) {
        var st = MHAdShop.state(key);
        return st === 'ready' && !B.adReady() ? 'noad' : st;
    }
    /**
     * Nút video + chip hạn mức dùng chung (thẻ item, khay FREE GEMS / tim, gói ưu đãi). parent = node chứa (toạ độ o.x, o.y),
     * scope = Scope / Popup nhận chạm (có .on). o = {key, w, h, label: chữ khi sẵn sàng ("+35 <sprite=0>"; nút có số kèm icon),
     * icon: khung icon đặt sau chữ (item: không có <sprite>), chip: true -> chip "n/N TODAY" (chipY so với nút), stampOn: node
     * nhận tem DAILY LIMIT (mặc định parent) tại stampX / stampY, within, onTap(st)}. Trả {node, pill, refresh(), state}.
     * 4 trạng thái khác nhau rõ (anh chốt câu 11): SẴN SÀNG viên teal có clapper (mc_btn_watch) thở nhẹ; ĐANG HỒI viên vàng
     * (mc_btn_gold) + đồng hồ + mm:ss; HẾT LƯỢT viên tối (mc_chip) "TOMORROW" (gói: "NEXT OFFER") + tem đỏ ĐẶC "DAILY LIMIT"
     * (tấm 9-slice mc_stamp, Codex gen/fb0911g/kit_stamp; chữ trắng viền đỏ sẫm tự co giữa mặt tem) đặt tại stampX / stampY cỡ
     * stampW x stampH, xoay stampRot (0 = thẳng) — người gọi chọn cỡ / góc để tem nằm TRỌN trong mặt thẻ / khung, cách mép >= 8;
     * dimOn = [node hình] tô 60 % sáng khi hết lượt (không xám chết); KHÔNG CÓ VIDEO viên đá xám (mc_btn_slate) "NO VIDEO". Chữ
     * trắng viền tối dày (luật chữ trên nền màu).
     */
    function adWidget(parent, scope, o) {
        var w = o.w || 170, h = o.h || 60, key = o.key, root = new cc.Node(), pill = new cc.Node();
        root.setName('mcAd');
        root.setPosition(o.x || 0, o.y || 0);
        parent.addChild(root, o.z === undefined ? 5 : o.z);
        root.addChild(pill, 0);
        var rd = MHArt.sprite(S2 + 'mc_btn_watch'), rz = MHArt.size(S2 + 'mc_btn_watch'), rk = rz.w ? w / rz.w : 1;
        rd.setScale(rd.getScaleX() * rk, rd.getScaleY() * rk);
        var bg = { ready: rd,
                   cd: MHArt.sliced(S2 + 'mc_btn_gold', [w, h], [0.14, 0.14, 0.3, 0.3], 4),
                   out: MHArt.sliced(S2 + 'mc_chip', [w, h], [0.22, 0.22, 0.3, 0.3], 4),
                   noad: MHArt.sliced(S2 + 'mc_btn_slate', [w, h], [0.14, 0.14, 0.3, 0.3], 4) }, k;
        for (k in bg) pill.addChild(bg[k], 0);
        var fs = Math.round(h * 0.5), tw = w - 10;
        // sẵn sàng: clapper chiếm ~30 % trái của mc_btn_watch -> chữ (và icon) dồn sang phải
        var tReady = lab(o.label || 'WATCH', fs, { box: [tw * 0.62, h, 4] });
        tReady.setPosition(w * 0.17 - (o.icon ? 14 : 0), 0);
        pill.addChild(tReady, 1);
        var ic = null;
        if (o.icon) {
            ic = MHArt.sprite(o.icon, o.iconSs || [1, 1]);
            ic.setPosition(w * 0.17 - 14 + MHArt.tmpWidth(o.label || '', 'Lilita', fs) / 2 + 6 + MHArt.size(o.icon).w * (o.iconSs ? o.iconSs[0] : 1) / 2, 0);
            pill.addChild(ic, 1);
        }
        var clock = MHArt.sprite(S2 + 'mc_clock'), ck = (h * 0.62) / Math.max(1, MHArt.size(S2 + 'mc_clock').h);
        clock.setScale(clock.getScaleX() * ck, clock.getScaleY() * ck);
        clock.setPosition(-w * 0.27, 0);
        pill.addChild(clock, 1);
        var tCd = lab('00:00', fs, { box: [tw * 0.6, h, 4], oc: GOLD_INK });
        tCd.setPosition(w * 0.1, 0);
        pill.addChild(tCd, 1);
        var tOut = lab((AD_LABEL.out[key] || 'TOMORROW'), Math.round(fs * 0.86), { box: [tw, h, 4] });
        pill.addChild(tOut, 1);
        var tNo = lab(AD_LABEL.noad, Math.round(fs * 0.86), { box: [tw, h, 4], oc: '#2a2f3aff' });
        pill.addChild(tNo, 1);
        // chip "n/N TODAY": chip tối viền vàng (mc_chip) + huy hiệu video tròn (mc_vbadge) + chữ
        var chip = null, tChip = null;
        if (o.chip) {
            var cp = todayChip(o.chipW || Math.round(w * 0.92));
            chip = cp.node;
            tChip = cp.text;
            chip.setPosition(0, o.chipY === undefined ? -h * 0.5 - 24 : o.chipY);
            root.addChild(chip, 1);
        }
        // tem DAILY LIMIT: tấm đỏ đặc 9-slice (mc_stamp) cỡ stampW x stampH, chữ trắng viền đỏ sẫm tự co giữa mặt tem (lề 12 mỗi
        // bên), xoay stampRot, bung lúc hiện; hình (dimOn) tô 60 % sáng
        var stampOn = o.stampOn || parent, stamp = null, dimOn = o.dimOn || [];
        function mkStamp() {
            stamp = new cc.Node();
            stamp.setName('mcStamp');
            var sw = o.stampW || 150, sh = o.stampH || 50;
            stamp.addChild(MHArt.sliced(S2 + 'mc_stamp', [sw, sh], STAMP_BD, 4), 0);
            var fs = Math.round(sh * 0.56);
            var st = MHArt.text({ t: key === 'bundle' ? 'OFFER DONE' : 'DAILY LIMIT', f: 'Lilita', fs: fs, c: WT, al: 5, wrap: 0,
                                  ol: [0.2, '#7a1620ff'], auto: [10, fs] }, [sw - 24, sh - 6, 4]);
            stamp.addChild(st, 1);
            stamp.setRotation(o.stampRot === undefined ? -8 : o.stampRot);
            stamp.setPosition(o.stampX || 0, o.stampY === undefined ? 0 : o.stampY);
            stampOn.addChild(stamp, 90);
            MHLayout.restamp(stamp);
        }
        function dim(on) {
            for (var i = 0; i < dimOn.length; i++) {
                var v = dimOn[i] && (dimOn[i]._vis || dimOn[i]);
                if (v && v.setColor) MHArt.tint(v, on ? '#999999ff' : '#ffffffff');
            }
        }
        var cur = null, self = { node: root, pill: pill, state: null, labels: { ready: tReady } };
        self.refresh = function () {
            var st = adState(key), used = MHAdShop.used(key), max = MHAdShop.max(key);
            // nhãn MHArt.label: setText của chính node (MHLayout.setText chỉ cho node bố cục có _txt)
            if (tChip) tChip.setText(used + '/' + max + (key === 'bundle' ? '' : ' TODAY'));
            if (st === 'cd') tCd.setText(mmss(MHAdShop.wait(key)));
            if (st !== cur) {
                cur = self.state = st;
                for (k in bg) bg[k].setVisible(k === st);
                tReady.setVisible(st === 'ready');
                if (ic) ic.setVisible(st === 'ready');
                clock.setVisible(st === 'cd');
                tCd.setVisible(st === 'cd');
                tOut.setVisible(st === 'out');
                tNo.setVisible(st === 'noad');
                MHLayout.breathe(pill, st === 'ready');
                dim(st === 'out');
                if (st === 'out') {
                    if (!stamp) mkStamp();
                    stamp.setVisible(true);
                    MHLayout.popIn(stamp, 0, { from: 1.6, over: 0.94 });
                } else if (stamp) stamp.setVisible(false);
            }
        };
        self.refresh();
        scope.on(pill, function () { if (o.onTap) o.onTap(self.state); }, { rect: [0, 0, w, h], down: 0.94, within: o.within || null });
        return self;
    }
    /**
     * Luồng video đổi hàng (thay purchase IAP giả; theo AdsShopItemManager.OnClickWatchAd gốc). o = {layer (tầng popup đang
     * mở; thoại SUCCESS ở tầng layer + 1, BlackCover ngay dưới nó), text(nth) -> chữ thoại SUCCESS (null = không thoại),
     * grant(nth) cộng hàng + hiệu ứng (sau OK / chạm nền), onEnd(ok)}.
     *  - không mở được video (no-fill lúc bấm): lớp phủ tự hết giờ -> "Service unavailable" (gốc); KHÔNG trừ lượt, không hồi
     *  - bỏ ngang: gỡ lớp phủ, MHAdShop.cancel (hồi, không trừ lượt)
     *  - xem hết: cover.hold, MHAdShop.use -> nth (lượt thứ mấy); sfx_buy_gem; thoại SUCCESS rồi grant(nth) (hoặc grant ngay)
     * Bấm lúc chưa sẵn sàng: hết lượt -> toast "Daily limit reached..."; đang hồi -> toast "Next video in mm:ss"; không có video
     * -> toast gốc "No video available...". Trả true nếu đã mở video.
     */
    function watchFor(host, key, o) {
        o = o || {};
        var st = adState(key);
        if (st === 'out') { B.toast(key === 'bundle' ? 'Offer complete! Come back next time.' : 'Daily limit reached, come back tomorrow!'); return false; }
        if (st === 'cd') { B.toast('Next video in ' + mmss(MHAdShop.wait(key))); return false; }
        if (st === 'noad') { B.toast('No video available, please try again later'); return false; }
        MHSound.play('sfx_click_positive');
        var dl = (o.layer || 0) + 1, cover = B.blackCover(host, MHLayout.layerZ(host, dl) - 1);
        function end(ok) { if (o.onEnd) o.onEnd(ok); }
        B.rewarded(function (got, shown) {
            if (!shown) { cover = null; return; }     // lớp phủ tự hết giờ (Service unavailable)
            if (!got) { cover.close(); cover = null; MHAdShop.cancel(key); end(false); return; }
            var nth = MHAdShop.use(key);
            MHSound.play('sfx_buy_gem');
            var txt = o.text ? o.text(nth) : null;
            function give() { if (cover) { cover.close(); cover = null; } if (o.grant) o.grant(nth); end(true); }
            if (!txt) { give(); return; }
            cover.hold();
            B.dialog(host, { text: txt, ok: 'OK', layer: dl, onOk: give, onCancel: give });
        }, true);
        return true;
    }
    var ITEM_FLY_Z = 2000;   // trên mọi popup (tầng 5 = topZ + 160)
    /**
     * ItemShopItemManager.StartBuyEffect: min(8, tổng số item của gói) bản sao icon thẻ (flyingSamples = gemPackIcon; thẻ
     * Total Recall bốc ngẫu nhiên 1 trong 3 icon). ObjectPool.Spawn đặt bản sao ở gốc màn, giữ localScale riêng của icon
     * (không nhân scale các cha), tại vị trí icon đầu, bản sau đè bản trước (z lùi 0,1). Bản j toả tới hướng lên xoay
     * Lerp(5, 720, j/n) độ, xa Lerp(0,1, 1,3, j/n) m (DOMove 0,8 x 0,8 = 0,64 s); chờ 0,8 s rồi cứ 0,1 s một bản DOMove
     * 0,3 s tới (0, extendedUpperRight.y + 5 m) — giữa, trên mép trên màn 5 m — xong trả về pool.
     */
    function itemFly(host, card, total) {
        var st = host.stage, icons = [], i;
        for (i = 0; i < 3; i++) {
            var ic = MHLayout.find(card, i ? 'gemPackIcon (' + i + ')' : 'gemPackIcon');
            if (ic && ic._def && ic._def.sp) icons.push(ic);
        }
        var n = Math.min(8, total);
        if (!st || !icons.length || n < 1) return;
        var p0 = st.convertToNodeSpace(icons[0].convertToWorldSpace(cc.p(0, 0))), ty = host.hy + 500;
        for (var j = 0; j < n; j++) {
            var d = icons[Math.floor(Math.random() * icons.length)]._def, s = d.s || [1, 1], ss = d.ss || [1, 1];
            var g = MHArt.sprite(d.sp, [s[0] * ss[0], s[1] * ss[1]]);
            var f = j / n, ang = (5 + 715 * f) * Math.PI / 180, r = (0.1 + 1.2 * f) * 100;
            g.setPosition(p0.x, p0.y);
            st.addChild(g, ITEM_FLY_Z + j);
            g.runAction(cc.moveTo(0.64, p0.x - Math.sin(ang) * r, p0.y + Math.cos(ang) * r).easing(cc.easeQuadraticActionOut()));
            g.runAction(cc.sequence(cc.delayTime(0.8 + 0.1 * j),
                                    cc.moveTo(0.3, 0, ty).easing(cc.easeQuadraticActionOut()), cc.removeSelf()));
        }
    }

    /**
     * PkmIconManager: quái + vòng kẹo (màu hạng) + nhãn Lv./hạng + ruy băng B/A/S.
     * o = {level: hiện "Lv.N" (mặc định hạng chữ), candy: vòng + "<size=140%>c</size>/cần", isNew}.
     */
    function icon(node, id, o) {
        if (!node) return;
        o = o || {};
        var sw = MHLayout.find(node, 'scaleWrapper') || node, mon = MHData.monsters[id];
        if (!mon) return;
        var tc = tierColor(mon.tier);
        // reskin: thẻ đá chữ nhật (tab Team / Encyclopedia, mockup gen/mc_m2_team) — không vòng kẹo, không ruy băng hạng,
        // viên "Lv.N" xanh giữ màu, quái vừa thẻ
        var mcc = MHLayout.find(sw, 'mcCard'), rsCard = !!(mcc && mcc._def && mcc._def.sl);
        B.setSprite(MHLayout.find(sw, 'monster'), 'PokemonCollection/' + id);
        B.fitMon(MHLayout.find(sw, 'monster'), id);
        var gb = MHLayout.find(sw, 'candyBarGrayBg');
        if (gb && gb._vis) MHArt.tint(gb._vis, B.tierBg(mon.tier));
        var tb = MHLayout.find(sw, 'TierBg');
        if (tb) {
            tb.setVisible(o.level !== false);
            if (tb._vis && !rsCard) MHArt.tint(tb._vis, tc);
            MHLayout.setText(MHLayout.find(tb, 'tierText') || MHLayout.find(tb, 'TextMeshPro'),
                             o.level ? 'Lv.' + MHProfile.level(id) : MHRules.TIER_NAME[mon.tier]);
        }
        var rib = MHLayout.find(sw, 'TierRibbon') || MHLayout.find(sw, 'TierRibbon (1)') || MHLayout.find(sw, 'tierRibbon');
        if (rib) {
            var rn = RIBBON[mon.tier];
            rib.setVisible(!!rn && !rsCard);
            if (rn) B.setSprite(rib, rn);
        }
        var bar = MHLayout.find(sw, 'candyBarProgress'), txt = MHLayout.find(sw, 'progressText');
        if (o.candy) {
            var c = MHProfile.levelUpCost(id), cur = MHProfile.candy(id), up = !c.max && cur >= c.candy;
            if (bar) {
                bar.setVisible(!rsCard);
                if (bar._vis && bar._vis.setPercentage) {
                    bar._vis.setPercentage(c.max ? 100 : Math.min(100, 100 * cur / Math.max(1, c.candy)));
                    MHArt.tint(bar._vis, tc);
                }
            }
            if (txt) {
                // popup thông tin quái tắt chữ kẹo (MonsterInfoIconSection.Init(.., enableProgressText false))
                txt.setVisible(o.progress !== false);
                MHLayout.setText(txt, c.max ? 'MAX' : '<size=140%>' + cur + '</size>/' + c.candy);
            }
            // đợt 10: đủ kẹo lên cấp = mũi tên LÊN xanh nhún ở góc thẻ (viền sáng nhấp nháy upgradeGlowEffect bỏ hẳn)
            lvUp(sw, up);
        } else {
            if (bar) bar.setVisible(false);
            if (txt) txt.setVisible(false);
            lvUp(sw, false);
        }
        var nn = MHLayout.find(sw, 'newNotiWrapper') || MHLayout.find(sw, 'newNoti');
        if (nn) nn.setVisible(!!o.isNew);
        var cov = MHLayout.find(sw, 'monsterCover');
        if (cov) cov.setVisible(false);
    }

    /**
     * Đợt 10 (anh 09/11 "khi thú đủ mảnh, hiện mũi tên xanh như tile tammer thay vì nhấp nháy"): huy hiệu mũi tên LÊN xanh
     * (mc_lvup, Codex gen/fb0911c) ở góc DƯỚI TRÁI thẻ quái (không đè cấp / số kẹo / nút X), nhún nhịp LVUP_BOB (lên xuống px,
     * nửa chu kỳ s) — không loé, không chớp tắt; viền sáng nhấp nháy upgradeGlowEffect gốc tắt hẳn. Dựng một lần mỗi thẻ (con
     * của scaleWrapper -> cỡ theo thẻ), góc tính từ cỡ thẻ mcCard (9-slice: dim; ảnh: cỡ ảnh) hoặc viền sáng cũ. Mọi lối báo đủ
     * kẹo dùng nó: icon() (tab Team ô đội + bộ sưu tập + Encyclopedia, popup đổi đội / thông tin / mua quái, quà ngày) và
     * MHUpgrade (thẻ to popup lên cấp / tiến hoá / nở trứng).
     */
    var LVUP_SP = 'OfficialSpriteCollection2/mc_lvup', LVUP_BOB = [6, 0.42], LVUP_IN = [0.44, 0.48];
    function lvUp(sw, on) {
        if (!sw) return;
        var g = MHLayout.find(sw, 'upgradeGlowEffect');
        if (g) g.setVisible(false);
        var a = sw._lvUp;
        if (!on) {
            if (a) a.setVisible(false);
            return;
        }
        if (!a) {
            if (!(MHArt.has && MHArt.has(LVUP_SP))) return;
            var ref = MHLayout.find(sw, 'mcCard') || g, w = 180, h = 166, cx = 0, cy = 0, z = MHArt.size(LVUP_SP);
            if (ref) {
                var d = ref._def && ref._def.dim, v = ref._vis;
                if (d) { w = d[0]; h = d[1]; }
                else if (v) { w = v.getContentSize().width * Math.abs(v.getScaleX()); h = v.getContentSize().height * Math.abs(v.getScaleY()); }
                cx = ref.getPositionX();
                cy = ref.getPositionY();
            }
            a = sw._lvUp = new cc.Node();
            a.setName('mcLvUp');
            a.addChild(MHArt.sprite(LVUP_SP), 0);
            a.setPosition(cx - w / 2 + z.w * LVUP_IN[0], cy - h / 2 + z.h * LVUP_IN[1]);
            sw.addChild(a, 1000);
            MHLayout.restamp(a, -1.2);
            a.runAction(cc.repeatForever(cc.sequence(cc.moveBy(LVUP_BOB[1], 0, LVUP_BOB[0]).easing(cc.easeSineInOut()),
                                                     cc.moveBy(LVUP_BOB[1], 0, -LVUP_BOB[0]).easing(cc.easeSineInOut()))));
        }
        a.setVisible(true);
    }
    // ------------------------------------------------------------------ thẻ item video / khay video (đợt 13)
    var CARD_TPL = 'HorizontalScrollableArea/Container/ShopLayout/ShopScrollArea/Container/ItemSection/content/itemShopItem';
    var DOCK_TPL = 'HorizontalScrollableArea/Container/ShopLayout/ShopScrollArea/Container/SpecialOfferSection/NewFreeGemWatchAds/bg (1)';
    var CARD_X = [-330, -110, 110, 330];             // tools/mh_reskin.py _CARD13: thẻ mẫu 200 x 300, 4 thẻ một hàng cách 220
    var ITEM_ICON = [S2 + 'item_1', S2 + 'item_2', S2 + 'item_3', S2 + 'mc_luckybox'];
    var ITEM_LABEL = ['Meteor', 'Storm', 'Freezer', 'Lucky Box'];
    /**
     * Thẻ item video k (0..2 +1 Meteor / Storm / Freezer, 3 LUCKY BOX = +1 ngẫu nhiên) dựng từ mẫu itemShopItem của Shop (đã
     * reskin): tên trên, icon giữa + "+1" góc phải, nút video (adWidget, chữ "+1" + icon item) dưới, chip n/N TODAY treo mép
     * dưới. Bấm: watchFor khoá 'item<k>' -> thoại SUCCESS kèm tên item (Lucky Box lộ item rút được) -> +1 item (MHProfile.addItem)
     * + itemFly. o = {layer, within, onGot(id)}. Trả node thẻ (có .ad = widget để refresh mỗi giây).
     */
    function adCard(host, parent, scope, k, x, y, o) {
        o = o || {};
        var d = MHLayout.def('StartScene', CARD_TPL), card = MHLayout.build(d);
        card.setName('mcAdCard' + k);
        card.setPosition(x, y);
        card.setVisible(true);
        parent.addChild(card, MHLayout.zOrder(d));
        MHLayout.restamp(card);
        // mẫu là thẻ Meteor gốc: giá / viên giá tắt, số lượng -> "+1" góc phải icon
        var price = MHLayout.find(card, 'price'), pill = MHLayout.find(card, 'mcPill');
        if (price) price.setVisible(false);
        if (pill) pill.setVisible(false);
        MHLayout.setText(MHLayout.find(card, 'gemPackName'), ITEM_LABEL[k]);
        var ic = MHLayout.find(card, 'gemPackIcon');
        if (ic) {
            // _def của icon ghi lại theo hình mới: itemFly lấy sp / ss từ _def (mẫu là thẻ Meteor)
            var nd = {}, kk;
            for (kk in ic._def) nd[kk] = ic._def[kk];
            nd.sp = ITEM_ICON[k];
            if (k === 3) nd.ss = [1.1, 1.1];
            ic._def = nd;
            B.setSprite(ic, nd.sp, nd.ss);
        }
        var qty = MHLayout.find(card, 'TextMeshPro');
        if (qty) { MHLayout.setText(qty, '+1'); qty.setPosition(62, -22); }
        var key = 'item' + k;
        card.ad = adWidget(card, scope, {
            key: key, x: 0, y: -98, w: 170, h: 58, label: '+1', icon: ITEM_ICON[k], iconSs: k === 3 ? [0.36, 0.36] : [0.4, 0.4],
            chip: true, chipY: -52, chipW: 160, stampOn: card, stampY: 32, stampW: 150, stampH: 50, stampRot: -8, dimOn: [ic, qty],
            within: o.within,
            onTap: function () {
                watchFor(host, key, {
                    layer: o.layer,
                    text: function () {
                        var id = card._got = MHAdShop.itemOf(k);
                        // đợt 16: "1" + tên item nối bằng dấu cách không ngắt (không tách "1" / "Freezer!" sang 2 dòng)
                        return (k === 3 ? 'LUCKY BOX opened: ' : "You've watched a video and received ") + '1' + MHArt.NBSP +
                               MHRules.ITEM_NAME[id] + '!';
                    },
                    grant: function () {
                        var id = card._got === undefined ? MHAdShop.itemOf(k) : card._got;
                        card._got = undefined;
                        MHProfile.addItem(id, 1);
                        itemFly(host, card, 1);
                        card.ad.refresh();
                        if (o.onGot) o.onGot(id);
                    }
                });
            }
        });
        return card;
    }
    /**
     * Khay FREE GEMS / tim (ô "dock" 400 x 230 của tấm NewFreeGemWatchAds): chữ "Watch a video for" trên, nút video "+N <icon>"
     * giữa, chip n/N TODAY dưới, dòng bonus vàng ("+50 BONUS included!" khi lượt kế có bonus). o = {key ('gem' | 'heart'),
     * amount() -> số của lượt kế, sprite (0 gem / 3 tim), within, onTap}. Trả widget (refresh() cập nhật cả số / bonus).
     */
    function adDock(host, dock, scope, o) {
        var ad = MHLayout.find(dock, 'adsText'), icon = MHLayout.find(dock, 'adsIcon');
        if (icon) icon.setVisible(false);
        MHLayout.setText(ad, 'Watch a video for');
        if (ad) ad.setPosition(0, 76);
        var bonus = lab('', 24, { c: '#ffe18aff', olw: 0.14 });
        bonus.setPosition(0, -100);
        dock.addChild(bonus, 6);
        var w = adWidget(dock, scope, {
            key: o.key, x: 0, y: 14, w: 220, h: 68, label: '+' + o.amount() + ' <sprite=' + o.sprite + '>', chip: true, chipY: -64,
            chipW: 200, stampOn: dock, stampY: 74, stampW: 230, stampH: 36, stampRot: 0, within: o.within, onTap: o.onTap
        });
        var base = w.refresh, lastN = null;
        w.refresh = function () {
            base();
            var n = o.amount(), bn = o.key === 'gem' ? MHAdShop.nextBonus() : 0;
            if (n !== lastN) { lastN = n; w.labels.ready.setText('+' + n + ' <sprite=' + o.sprite + '>'); }
            if (ad) ad.setVisible(w.state !== 'out');      // tem DAILY LIMIT đè chỗ dòng "Watch a video for"
            var bt = bn && w.state !== 'out' ? '+' + bn + ' BONUS included!' : '';
            if (bonus.getText() !== bt) { bonus.setText(bt); if (bt) MHLayout.popIn(bonus, 0, { from: 0.5 }); }
        };
        w.refresh();
        return w;
    }

    // ------------------------------------------------------------------ BuyItemPopup / BuyGemPopup (đợt 13: video)
    /**
     * BuyItemPopup: khung frame_shop_small (gốc frame_shop_large 6 thẻ) + tiêu đề ITEM SHOP + 4 thẻ video (adCard) một hàng; 6 thẻ
     * IAP gốc tắt (tools/mh_reskin.py). Tiêu đề chữ "Watch a video to get items!". cb() sau mỗi lần nhận (ITEMS / EMERGENCY
     * trong trận dựng lại số item). layer: popupUILayer gốc (mở từ ZoneInfo là tầng 2).
     */
    function buyItem(host, k, cb, layer) {
        var p = open(host, 'buyitempopup', { layer: layer });
        var sec = p.find('content/ItemSection (1)/bg');
        p.text('content/Title (3)', 'Watch a video to get items!');
        // nền đăng ký TRƯỚC: nút đăng ký sau được ưu tiên khi chạm trùng
        p.bind({ ClosePopup: function () { p.close(); } });
        var cards = [];
        for (var i = 0; i < 4; i++) cards.push(adCard(host, sec, p, i, CARD_X[i], -34, { layer: layer, onGot: function () { if (cb) cb(); } }));
        p.node.schedule(function () { for (var j = 0; j < cards.length; j++) cards[j].ad.refresh(); }, 1);
        p.onBack = function () { p.close(); };
        cardsWow([p.find('content/Title (3)'), MHLayout.find(sec, 'title')], cards);
        return p;
    }
    /** Wow 05/11 (MH_FX): tiêu đề (chữ + biển) bung, các thẻ bung so le (đều trước tapMax). */
    function cardsWow(titles, list) {
        var F = MH_FX;
        MHLayout.stagger(titles, F.body0 - 0.04, 0.04, { from: 0.4 });
        MHLayout.stagger(list, F.body0, (F.tapMax - F.body0) / Math.max(1, list.length));
    }
    /**
     * BuyGemPopup "Missing N gems!" (BuyGemPopupData gốc, tầng layer; missing <= 0: "You're out of gem!"): 6 gói gem IAP tắt
     * (GemSection (1) ẩn), thay bằng tấm FREE GEMS của Shop (mỏ gem + khay video, cùng bộ đếm 'gem'). Nhận xong: gem bay về
     * thanh gem (sảnh) / thanh gem trận; còn thiếu thì tiêu đề "Missing N gems!" đếm lại, đủ thì đóng popup. Hết lượt: tem
     * DAILY LIMIT + nút TOMORROW (vẫn mở để người chơi thấy vì sao).
     */
    function buyGem(host, missing, layer) {
        var p = open(host, 'buygempopup', { layer: layer });
        var sec = p.find('wrapper/GemSection (1)');
        if (sec) sec.setVisible(false);
        var need = missing;
        function title() {
            p.text('wrapper/Title (3)', need > 0 ? B.loc('MISSING_GEM', need).replace('Get some gems', 'Watch a video for free gems')
                                                 : B.loc('OUT_OF_GEM_QUES').replace('Buy some?', 'Watch a video for free gems'));
        }
        title();
        var tt = p.find('wrapper/Title (3)');
        if (tt) tt.setPosition(15, 330);
        p.bind({ OnBackgroundClicked: function () { p.close(); } });
        var d = MHLayout.def('StartScene', DOCK_TPL), panel = MHLayout.build(d), wrap = p.find('wrapper');
        panel.setPosition(0, -60);
        panel.setVisible(true);
        wrap.addChild(panel, -1);
        MHLayout.restamp(panel);
        var w = adDock(host, MHLayout.find(panel, 'dock'), p, {
            key: 'gem', sprite: 0, amount: function () { return MHProfile.freeGemAmount(); },
            onTap: function () {
                freeGem(host, { layer: layer, onDone: function (got) {
                    if (got) { need -= got; title(); if (need <= 0 && !p.closed) p.close(); }
                    w.refresh();
                } });
            }
        });
        p.node.schedule(function () { w.refresh(); }, 1);
        p.onBack = function () { p.close(); };
        cardsWow([tt, MHLayout.find(panel, 'title')], [MHLayout.find(panel, 'gemDeco'), MHLayout.find(panel, 'dock')]);
        return p;
    }
    /**
     * Thiếu gem ở sảnh (OpenOutOfGemPopupCmd gốc): thoại "NOT ENOUGH GEM! VISIT SHOP TO GET SOME MORE?" một nút OK
     * -> đóng mọi popup, sang Shop mục gem (GemBarManager.OnAddGemIconClicked); chạm nền chỉ đóng. layer = tầng của
     * popup gọi + 1 (ZoneInfo mua "No cooldown" là + 2). Host không có Shop (trong trận) thì mở BuyGemPopup.
     */
    function outOfGem(host, need, layer) {
        MHSound.play('sfx_not_enough_gem');
        if (!host.openGemShop) return buyGem(host, Math.max(0, need - MHProfile.gems()));
        return B.dialog(host, { text: 'NOT ENOUGH GEM! VISIT SHOP TO GET SOME MORE?', ok: 'OK', layer: layer || 1,
                                onOk: function () { host.openGemShop(); } });
    }

    // ------------------------------------------------------------------ ZoneInfoPopup
    /**
     * Giá "No cooldown" (ZoneInfoPopupManager.SetupData, rút lại mỗi lần mở popup VÀ mỗi lần đổi khu): 65% có SALE OFF
     * (60% x0,7, 40% x0,4, RoundToInt), không thì nocooldownmaxprice.
     */
    function noCooldownOffer() {
        var max = MHData.constants.nocooldownmaxprice || 150;
        if (Math.random() < 0.65) return { price: Math.round(max * (Math.random() < 0.6 ? 0.7 : 0.4)), sale: true };
        return { price: max, sale: false };
    }
    /** DOPunchScale(punch, 0,3 s, vibrato 10, elasticity 1): 3 nhịp OutQuad 0,05 / 0,1 / 0,15 s: +punch, -2/3 punch, về gốc. */
    function punchScale(n, px, py) {
        if (!n) return;
        if (!n._ps) n._ps = [n.getScaleX(), n.getScaleY()];
        var sx = n._ps[0], sy = n._ps[1];
        function e(a) { return a.easing(cc.easeQuadraticActionOut()); }
        n.stopActionByTag(PUNCH_TAG);
        n.setScale(sx, sy);
        var a = cc.sequence(e(cc.scaleTo(0.05, sx + px, sy + py)), e(cc.scaleTo(0.1, sx - px * 2 / 3, sy - py * 2 / 3)),
                            e(cc.scaleTo(0.15, sx, sy)));
        a.setTag(PUNCH_TAG);
        n.runAction(a);
    }
    /**
     * host: sảnh (có startBattle) hoặc trận. Đổi khu bằng mũi tên chỉ dựng lại popup, đảo ở sảnh giữ nguyên (như gốc).
     * START (khu đã mở) -> host.startBattle(zone); khu kế tiếp: trả gem mở khu; khu xa hơn: "UNLOCK PREV. ZONE FIRST".
     */
    function zoneInfo(host, zone) {
        var p = open(host, 'zoneinfopopup');
        var c = p.find('frame/Content'), cur = zone, offer = null;
        var sec = MHLayout.find(c, 'monster section'), sample = MHLayout.find(sec, 'monsterSample');
        var slots = [], i;
        if (sample) {
            sample.setVisible(false);
            for (i = 0; i < 12; i++) {
                var s = new cc.Node();
                s.setPosition(-350 + 140 * (i % 6), sample.getPositionY() - 125 * Math.floor(i / 6));
                sec.addChild(s, sample.getLocalZOrder());
                slots.push(s);
            }
        }
        var city = null;
        function setup() {
            city = MHData.cities[cur];
            var area = MHProfile.areaCount(), locked = cur >= area;
            var ic = MHLayout.find(c, 'cityIcon');
            B.setSprite(ic, 'islandDock' + (city.theme || 0));
            if (ic._vis) MHArt.tint(ic._vis, locked ? LOCKED : '#ffffffff');
            var boss = MHLayout.find(ic, 'boss');
            B.setSprite(boss, 'PokemonCollection/' + city.boss[0]);
            if (boss && boss._vis) MHArt.tint(boss._vis, locked ? LOCKED : '#ffffffff');
            MHLayout.setText(MHLayout.find(ic, 'zoneText'), 'zone ' + (cur + 1));
            // quái hoang: pkmlist (chưa bắt = màu khoá) rồi hiddenmonsters (chưa bắt = bóng đen), tối đa 12
            var list = [], k;
            for (k = 0; k < city.pkmlist.length; k++) list.push({ id: city.pkmlist[k], hid: false });
            for (k = 0; k < (city.hiddenmonsters || []).length; k++) list.push({ id: city.hiddenmonsters[k], hid: true });
            for (k = 0; k < slots.length; k++) {
                var e = list[k], sl = slots[k];
                sl.removeAllChildren(true);
                if (!e) continue;
                // reskin 04/11 (anh: "các thú hiển thị quá bé"): vừa ô 128 x 110 theo hình thật thay x0,5 cố định
                var pn = 'PokemonCollection/' + e.id, sp = MHArt.sprite(pn), pz = MHArt.size(pn), pa = MHArt.axes(pn);
                if (pz.w > 0 && pz.h > 0 && pa) {
                    var pf = Math.min(128 / pz.w, 110 / pz.h);
                    sp.setScale(pa[0] * pf, pa[1] * pf);
                }
                if (!MHProfile.isCaught(e.id)) MHArt.tint(sp, e.hid ? '#000000ff' : LOCKED);
                sl.addChild(sp);
            }
            var st = MHLayout.find(c, 'startBtn/startText (1)');
            if (!locked) MHLayout.setText(st, 'START');
            else if (cur === area) MHLayout.setText(st, MHRules.zonePrice(cur) + ' <sprite=0>\n<size=70%>UNLOCK ZONE ' + (cur + 1));
            else MHLayout.setText(st, '<size=60%>UNLOCK\nPREV. ZONE FIRST');
            if (!MHProfile.noCooldown()) offer = noCooldownOffer();
            items();
        }
        var itemNames = ['item', 'item (1)', 'item (2)'], is = MHLayout.find(c, 'itemSection');
        function items() {
            // OnChangeItemQuantity: hết item (x0) thì icon tô lockedColor
            for (var k = 0; k < 3; k++) {
                var it = MHLayout.find(is, itemNames[k]), n = MHProfile.itemCount(k);
                MHLayout.setText(MHLayout.find(it, 'itemQuantity'), 'x' + n);
                MHLayout.setText(MHLayout.find(it, 'desc'), B.loc('ITEM_DESC_' + k));
                if (it && it._vis) MHArt.tint(it._vis, n < 1 ? LOCKED : '#ffffffff');
            }
            // chưa có: x0 + icon tô lockedColor + nút giá; đã có: x1 + icon trắng, ẩn nút giá và SALE OFF
            var nc = MHLayout.find(is, 'itemNoCooldown'), has = MHProfile.noCooldown();
            MHLayout.setText(MHLayout.find(nc, 'itemQuantity'), 'x' + (has ? 1 : 0));
            if (nc && nc._vis) MHArt.tint(nc._vis, has ? '#ffffffff' : LOCKED);
            var bt = MHLayout.find(nc, 'buyText');
            if (bt) bt.setVisible(!has);
            if (!has) MHLayout.setText(bt, offer.price + '<sprite=0>');
            var so = MHLayout.find(nc, 'saleOffIcon');
            if (so) so.setVisible(!has && offer.sale);
        }
        function change(d) {
            var n = MHData.cities.length;
            cur = (cur + d + n) % n;
            setup();
            // wow 05/11: đổi khu thì đảo + quái hoang bung lại
            MHLayout.popIn(MHLayout.find(c, 'cityIcon'), 0, { from: 0.7 });
            MHLayout.stagger(slots, 0.04, 0.025, { from: 0.4 });
        }
        p.bind({
            OnPrevZoneClicked: function () { change(-1); },
            OnNextZoneClicked: function () { change(1); },
            OnCloseButtonClicked: function () { p.close(); },
            OnBuyNoCooldownClicked: function () {
                if (MHProfile.noCooldown()) return;
                if (!MHProfile.spendGems(offer.price)) { outOfGem(host, offer.price, 2); return; }
                MHSound.play('sfx_buy_confirm');
                MHProfile.setNoCooldown(true);
                refreshTop(host);
                items();
                punchScale(MHLayout.find(is, 'itemNoCooldown'), -0.1, 0.15);
            },
            OnStartButtonClicked: function () {
                var area = MHProfile.areaCount();
                // khu đã mở: SetLastPlayedLevelIndex + loadPlaySceneSignal, không tiếng (click chồng lúc huỷ scene sảnh)
                if (cur < area) {
                    p.close();
                    if (host.startBattle) host.startBattle(cur);
                    return;
                }
                if (cur > area) {
                    B.dialog(host, { text: 'You must unlock Zone ' + cur + ' before you can unlock Zone ' + (cur + 1), ok: 'OK', layer: 1 });
                    return;
                }
                var price = MHRules.zonePrice(cur);
                if (MHProfile.gems() < price) { outOfGem(host, price, 1); return; }
                // OnStartButtonClicked gốc: sfx_buy_confirm, SubtractGem, event 6, SetMaxUnlockedArea, SetupData, event 8
                // — không hiệu ứng, không sfx_unlock_area (tiếng đó của SafariIslandBehavior.UnlockingZone: mở khu theo sao)
                var r = MHProfile.unlockNextArea();
                if (!r.ok) return;
                MHSound.play('sfx_buy_confirm');
                refreshTop(host);
                setup();
                MHChallenge.zoneUnlocked();
            }
        });
        for (i = 0; i < 3; i++) (function (k) {
            p.on(MHLayout.find(is, itemNames[k] + '/buyButton'), function () { buyItem(host, k, items, 2); });
        })(i);
        p.onBack = function () { p.close(); };
        setup();
        // wow 05/11 (MH_FX): đảo khu bung + quầng sáng sau đảo, quái hoang bung lần lượt, item bung so le, START thở
        var F = MH_FX, W = MHLayout, cic = MHLayout.find(c, 'cityIcon');
        W.popIn(cic, F.body0 - 0.06, { from: 0.4 });
        if (cic) W.glowFlash(c, cic.getPositionX(), cic.getPositionY(), 520, F.body0, { op: 160, col: '#bff6ffff', z: cic.getLocalZOrder() - 1 });
        W.stagger(slots, F.body0 + 0.06, 0.035, { from: 0.4 });
        W.stagger([MHLayout.find(is, 'itemNoCooldown'), MHLayout.find(is, 'item'), MHLayout.find(is, 'item (1)'),
                   MHLayout.find(is, 'item (2)')], F.body0, F.step * 0.7);
        W.popBreathe(MHLayout.find(c, 'startBtn'), F.body0 + F.step * 2);
        return p;
    }

    // ------------------------------------------------------------------ MonsterInfoPopup
    function fmt(s, vals) {
        return String(s).replace(/\{(\d+)\}/g, function (m, k) { return vals[+k] !== undefined ? vals[+k] : m; });
    }
    /** Mô tả skill: MONS_<id>_SKILLDESC điền các giá trị skill ở cấp hiện tại. */
    function skillText(id, lv) {
        var sk = MHRules.skillAt(id, lv), d = MHData.loc['MONS_' + id + '_SKILLDESC'] || '';
        return fmt(d, sk ? sk.values : []);
    }
    /** Giá "N <sprite=0>": GameTools.GetPriceTextColor (thiếu gem -> outOfGemTextColor, đủ -> #8912A1). */
    function priceText(n, gems) {
        if (!n) return;
        MHLayout.setText(n, gems + ' <sprite=0>');
        if (n._txt) n._txt.setTextColor(MHProfile.gems() < gems ? MHData.colors.outOfGemTextColor : '#8912a1ff');
    }
    /** FlashingEffect gốc (duration 0,5, minAlphaProportion 0,8): đổi CỨNG giữa màu gốc và 80% alpha mỗi 0,5 s. */
    function flashing(n, on) {
        if (!n) return;
        n.setVisible(on);
        var v = n._vis;
        if (!v) return;
        v.stopActionByTag(77);
        if (v._a0 === undefined) v._a0 = v.getOpacity();
        var a = v._a0, lo = Math.round(a * 0.8);
        v.setOpacity(a);
        if (!on) return;
        var act = cc.repeatForever(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
            v.setOpacity(v.getOpacity() === a ? lo : a);
        })));
        act.setTag(77);
        v.runAction(act);
    }
    /**
     * Chữ báo thiếu (MonsterInfoPopupManager.OnLevelUpBtnClicked / OnEvolveBtnClicked): đỏ outOfGemTextColor, tỉ lệ về 1,
     * DOPunchScale (k, k) 1 s vibrato 1 (1 -> 1 + k trong 1/3 s, về trong 2/3 s), xong trả màu trắng.
     */
    function redPunch(n, k) {
        if (!n) return;
        if (n._txt) n._txt.setTextColor(MHData.colors.outOfGemTextColor);
        n.setScale(1);
        MHLayout.punchScale(n, k, k, 1.0, 1, 1, function () { if (n._txt) n._txt.setTextColor('#ffffffff'); });
    }
    /**
     * Đầu bảng thông tin quái (MonsterInfoIconSection.Init + ElementInfoManager.Init): tên, ô hệ (hệ 9 = ẩn ô, màu nền /
     * chữ theo hệ), "Tier X" trên nền màu hạng + số sao. info = node TierAndInfo.
     */
    function infoHead(info, id) {
        var mon = MHData.monsters[id];
        MHLayout.setText(MHLayout.find(info, 'MonsterNameText'), mon.name);
        var el = MHLayout.find(info, 'elementInfo') || MHLayout.find(info, 'elementInfo (1)');
        function ele(n, k, tn) {
            if (!n) return;
            var on = k !== undefined && k < 9;
            n.setVisible(on);
            if (!on) return;
            if (n._vis) MHArt.tint(n._vis, MHData.eleBg[k]);
            var t = MHLayout.find(n, tn);
            MHLayout.setText(t, MHRules.ELE_TEXT[k]);
            if (t && t._txt) t._txt.setTextColor(MHData.eleText[k]);
        }
        ele(MHLayout.find(el, 'elementBg'), mon.ele[0], 'elementText');
        ele(MHLayout.find(el, 'elementBg2'), mon.ele[1], 'elementText2');
        var tb = MHLayout.find(info, 'TierBg'), star = MHRules.TIER_STAR[mon.tier];
        if (tb && tb._vis) MHArt.tint(tb._vis, tierColor(mon.tier));
        MHLayout.setText(MHLayout.find(tb, 'TierText'), 'Tier ' + MHRules.TIER_NAME[mon.tier]);
        for (var s = 0; s < 5; s++) {
            var sn = MHLayout.find(tb, 'stars/' + (s ? 'star (' + s + ')' : 'star'));
            if (sn) sn.setVisible(s < star);
        }
    }
    /**
     * ElementInfoManager: chạm ô hệ 1 / 2 (OnClickFirst/SecondElement) -> SetDetailBox: hộp "detail box" (khung tối, ô hệ
     * tên đầy đủ, chữ MHRules.elementDetail) hiện ngay, không hiệu ứng. Vùng chạm của hộp 2630 x 2626 px nằm trước mọi nút
     * của popup nên chạm đâu cũng chỉ đóng hộp (OnClickCloseDetail). Ô hệ và hộp không có tk2dUITweenItem: không co.
     * Hộp gốc nằm trong MonsterFullInfo, mà cây cocos vẽ MonsterFullInfo dưới nút Buy (hộp đè mép trên nút, gốc thì hộp ở
     * trước: z -14,3 so với -7,1): lần đầu chạm dựng một bản từ def vào khung `root` của popup, z trên mọi thứ, đúng chỗ
     * node gốc. Gọi SAU p.bind: nút đăng ký sau được xét trước.
     */
    var DETAIL_Z = 1100;
    function elementDetail(p, info, id, root) {
        var el = MHLayout.find(info, 'elementInfo') || MHLayout.find(info, 'elementInfo (1)');
        var src = el && MHLayout.find(el, 'detail box');
        if (!src) return;
        var mon = MHData.monsters[id], box = null;
        function make() {
            box = MHLayout.build(src._def);
            var par = src.getParent();
            var a = root.convertToNodeSpace(par.convertToWorldSpace(src.getPosition()));
            var b = root.convertToNodeSpace(par.convertToWorldSpace(cc.pAdd(src.getPosition(), cc.p(100, 0))));
            var k = cc.pDistance(a, b) / 100;
            box.setPosition(a);
            box.setScale(box.getScaleX() * k, box.getScaleY() * k);
            root.addChild(box, DETAIL_Z);
            MHLayout.restamp(box);
            p.scope.on(box, function () { box.setVisible(false); }, { press: false });
        }
        function show(k) {
            if (k === undefined || k >= 9) return;
            if (!box) make();
            var pill = MHLayout.find(box, 'elementBg (1)'), t = MHLayout.find(pill, 'elementText');
            if (pill && pill._vis) MHArt.tint(pill._vis, MHData.eleBg[k]);
            MHLayout.setText(t, MHRules.ELE_TEXT[k]);
            if (t && t._txt) t._txt.setTextColor(MHData.eleText[k]);
            MHLayout.setText(MHLayout.find(box, 'detail text'), MHRules.elementDetail(k));
            box.setVisible(true);
        }
        p.scope.on(MHLayout.find(el, 'elementBg'), function () { show(mon.ele[0]); }, { press: false });
        p.scope.on(MHLayout.find(el, 'elementBg2'), function () { show(mon.ele[1]); }, { press: false });
    }
    /**
     * MonsterInfoIconSection.UpdateData: "Level up available!" khi kẹo >= Candytoup (gốc không xét hết cấp), dòng sau
     * "Evolution available!" khi cấp >= evolv (gốc không xét có dạng tiến hoá hay không).
     */
    function upgradeText(id) {
        var lv = MHProfile.level(id), cost = MHProfile.levelUpCost(id);
        return (MHProfile.candy(id) >= cost.candy ? B.loc('LV_UP_AVAI') + '\n' : '') + (lv >= MHData.monsters[id].evolv ? B.loc('EVO_AVAI') : '');
    }
    /** Dòng cấp: "LV n" + (cấp sau cần bao nhiêu kẹo) hoặc "(MAX LEVEL)". */
    function levelLine(id) {
        var lv = MHProfile.level(id), cost = MHProfile.levelUpCost(id), mon = MHData.monsters[id];
        return cost.max ? 'LV ' + lv + '\n<size=70%>(MAX LEVEL)'
            : 'LV ' + lv + '\n<size=70%>(Lv.' + (lv + 1) + ' req: <size=100%>' + MHProfile.candy(id) + '</size>/' + cost.candy + ' ' + mon.name + ')';
    }
    var GROW3 = 110;     // khung popup quái cao thêm khi bảng chỉ số có hàng 3 (xem grow trong monsterInfo)
    /** o = {layer (mặc định 0), onChange()} */
    function monsterInfo(host, id, o) {
        o = o || {};
        var p = open(host, 'monsterinfopopup', { layer: o.layer });
        var bg = p.find('popupBg'), mon = MHData.monsters[id];
        var full = MHLayout.find(bg, 'MonsterFullInfo'), info = MHLayout.find(full, 'TierAndInfo');
        var skill = MHLayout.find(bg, 'MonsterSkillInfo'), btns = MHLayout.find(skill, 'Buttons');
        MHProfile.markSeenNew(id);
        function setup() {
            var lv = MHProfile.level(id), cost = MHProfile.levelUpCost(id), candy = MHProfile.candy(id);
            icon(MHLayout.find(full, 'NewMonsterIcon'), id, { level: false, candy: true, progress: false });
            infoHead(info, id);
            MHLayout.setText(MHLayout.find(info, 'levelSkillInfoText'), levelLine(id));
            var canUp = !cost.max && candy >= cost.candy;
            MHLayout.setText(MHLayout.find(info, 'upgradeAvailableText'), upgradeText(id));
            // skill hiện tại
            var cs = MHLayout.find(skill, 'CurSkillSection');
            B.setSprite(MHLayout.find(cs, 'SkillIcon'), 'OfficialSpriteCollection/' + id, [1.5, 1.5]);
            MHLayout.setText(MHLayout.find(cs, 'SkillNameText'), skillText(id, lv));
            // bảng chỉ số (SetSkillData): ô xếp theo thứ tự trên lưới 3 x 3 cố định của prefab, ô thừa ẩn; đủ kẹo
            // lên cấp thì xem trước giá trị cấp sau (chữ xanh + ô nhấp nháy)
            var stats = MHRules.skillStats(id, lv), nxt = canUp ? MHRules.skillStats(id, lv + 1) : null;
            var els = MHLayout.find(skill, 'SkillElements');
            for (var k = 0; k < 9; k++) {
                var w = MHLayout.find(els, k ? 'ElementWrapper (' + k + ')' : 'ElementWrapper'), e = stats[k], nv = undefined;
                if (!w) continue;
                w.setVisible(!!e);
                if (!e) continue;
                if (nxt) for (var q = 0; q < nxt.length; q++) if (nxt[q].t === e.t) nv = nxt[q].v;
                B.setSprite(MHLayout.find(w, 'elementIcon'), MHRules.STAT_ICON[e.t]);
                MHLayout.setText(MHLayout.find(w, 'elementText'), MHRules.statText(e, nv));
                flashing(MHLayout.find(w, 'bg/flashingEffect'), nv !== undefined && nv !== e.v);
            }
            // nút (SetButtons): vị trí cố định theo prefab (EVOLVE -300, LEVEL UP 0, USE/SWITCH 300)
            var ev = MHLayout.find(btns, 'EvolveBtnWrapper'), evo = MHData.monsters[mon.evoid];
            if (ev) {
                // EVOLVE: quái có dạng tiến hoá đang bật; đủ cấp thì nút xanh, chưa thì xám + "(Require Lv.N)"
                var showEvo = mon.evoid > 0 && !!evo && evo.on, evOk = mon.evolv <= lv;
                ev.setVisible(showEvo);
                if (showEvo) {
                    MHLayout.find(ev, 'activeEvoBtnBg').setVisible(evOk);
                    MHLayout.bounce(ev, evOk);   // SetButtons: nảy khi đủ cấp tiến hoá
                    MHLayout.find(ev, 'inactiveEvoBtnBg (1)').setVisible(!evOk);
                    MHLayout.setText(MHLayout.find(ev, 'inactiveEvoBtnBg (1)/lvRequiredToEvoText'), '(Require Lv.' + mon.evolv + ')');
                    priceText(MHLayout.find(ev, 'PriceText'), mon.evoprice);
                }
            }
            var lu = MHLayout.find(btns, 'LevelUpBtnWrapper');
            if (lu) {
                lu.setVisible(!cost.max);
                MHLayout.find(lu, 'activeLvUpBtnBg').setVisible(canUp);
                MHLayout.bounce(lu, canUp);   // SetButtons: nảy khi đủ kẹo lên cấp
                var ina = MHLayout.find(lu, 'inactiveLvUpBtnBg (1)');
                ina.setVisible(!canUp);
                MHLayout.setText(MHLayout.find(ina, 'expRequiredText (1)'), '(Require ' + cost.candy + ' ' + mon.name + ')');
                priceText(MHLayout.find(lu, 'PriceText'), cost.gems);
            }
            // anh 09/11: chữ nút rõ nghĩa — USE (quái chưa ở đội: chọn ô), SWAP (đã ở đội: đổi chỗ trong đội)
            var inTeam = MHProfile.team().indexOf(id) >= 0;
            MHLayout.setText(MHLayout.find(btns, 'UseButton/UseSwitchText'), inTeam ? 'SWAP' : B.loc('USE'));
            grow(stats.length > 6 ? GROW3 : 0);
        }
        /**
         * Anh 09/11 "khi chỉ số nhiều 3 dòng thì dòng 3 đè vào 3 button bên dưới": lưới chỉ số 3 x 3 cố định của prefab, hàng 3
         * (y -350 quanh tâm khung, đáy ~-392) trùng hàng nút (tâm -440, cao ~140). Có hàng 3 thì khung mc_panel cao thêm e ở
         * ĐÁY (mép trên giữ nguyên: nội dung trên dời lên e / 2 khi khung dời xuống e / 2), hàng nút xuống e.
         */
        function grow(e) {
            var was = bg._grow || 0, d = e - was, dim = bg._def && bg._def.dim;
            if (!d || !dim) return;
            if (bg._y0 === undefined) bg._y0 = bg.getPositionY();
            bg._grow = e;
            B.panelSize(bg, dim[0], dim[1] + e, bg._y0 - e / 2);
            var kids = bg.getChildren();
            for (var c = 0; c < kids.length; c++) {
                var n = kids[c];
                if (n === bg._vis || !n._def || /^mcStud/.test(n.getName())) continue;
                n.setPositionY(n.getPositionY() + d / 2);
            }
            btns.setPositionY(btns.getPositionY() - d);
        }
        // nút EVOLVE xám gốc không gắn onClick (nút LEVEL UP xám thì có) nên nhánh "(Require Lv.N)" đỏ + nảy của
        // OnEvolveBtnClicked không bao giờ chạy — lỗi gốc, đã sửa: gắn nút xám vào cùng hàm
        var evGray = MHLayout.find(btns, 'EvolveBtnWrapper/inactiveEvoBtnBg (1)');
        if (evGray) evGray._btn = 'OnEvolveBtnClicked';
        p.bind({
            ClosePopup: function () { p.close(); },
            OnEasterEggClicked: function () {},
            // EVOLVE: chưa đủ cấp (nút xám) -> "(Require Lv.N)" đỏ + nảy 0,3; thiếu gem -> thoại hết gem tầng trên; đủ ->
            // đóng popup này, mở EvolvePopup tầng 2
            OnEvolveBtnClicked: function () {
                if (MHProfile.level(id) < mon.evolv) { redPunch(MHLayout.find(btns, 'EvolveBtnWrapper/inactiveEvoBtnBg (1)/lvRequiredToEvoText'), 0.3); return; }
                if (MHProfile.gems() < mon.evoprice) { outOfGem(host, mon.evoprice, (o.layer || 0) + 1); return; }
                p.close();
                MHUpgrade.evolve(host, id, { onChange: o.onChange });
            },
            // LEVEL UP (cả nút xám): thiếu kẹo -> dòng cấp đỏ + nảy 0,1 trong 1 s; thiếu gem -> thoại hết gem; đủ -> đóng popup
            // này, mở LevelupPopup tầng 2 (trừ gem + kẹo lúc mở)
            OnLevelUpBtnClicked: function () {
                var c = MHProfile.levelUpCost(id);
                if (c.max) return;
                if (MHProfile.candy(id) < c.candy) { redPunch(MHLayout.find(info, 'levelSkillInfoText'), 0.1); return; }
                if (MHProfile.gems() < c.gems) { outOfGem(host, c.gems, (o.layer || 0) + 1); return; }
                p.close();
                MHUpgrade.levelUp(host, id, { onChange: o.onChange });
            },
            OnUserSwitchBtnClicked: function () {
                // anh 09/11 (Use / Switch khó dùng, Encyclopedia + USE thì 2 popup đè nhau): đóng popup này rồi chọn ô NGAY
                // trong tab TEAM (thẻ Monsters) — USE: chọn ô cho quái; SWAP: đổi chỗ trong đội (MHTeamTab chế độ chọn).
                // Sảnh không có tab TEAM (không xảy ra) thì về SwitchMemberPopup gốc.
                var tt = host.tabs && host.go ? (host.tabs[1] || null) : null;
                p.close();
                if (host.tabs && host.go) {
                    if (host.cur !== 1 || !tt) host.go(1);
                    tt = host.tabs[1];
                }
                if (tt && tt.startPlace) {
                    if (MHProfile.team().indexOf(id) >= 0) tt.startSwap(id);
                    else tt.startPlace(id);
                    return;
                }
                switchMember(host, id, function () { if (o.onChange) o.onChange(); });
            }
        });
        elementDetail(p, info, id, bg);
        p.onBack = function () { p.close(); };
        setup();
        // wow 05/11 (MH_FX): thẻ quái, bảng skill / chỉ số, chuỗi tiến hoá bung so le (nút LEVEL UP / EVOLVE nảy sẵn theo gốc)
        MHLayout.stagger([full, skill, MHLayout.find(bg, 'EvolutionInfo')], MH_FX.body0 - 0.04, MH_FX.step, { from: 0.8, over: 1.03 });
        return p;
    }

    // ------------------------------------------------------------------ SwitchMemberPopup
    /**
     * SwitchMemberManager gốc (popup phủ đúng khung tab TEAM, không tối cả màn). Hai chế độ:
     *  - quái CHƯA ở đội (candidate): icon quái + "Select monster to be replaced"; chạm ô đội đã mở -> quái bay vào
     *    ô, quái cũ bay ra chỗ icon (0,3 s), 0,5 s sau đóng (OnClickTeamMemberToSwap).
     *  - quái ĐÃ ở đội (gốc truyền candidateId -1): ẩn icon, "Swap members' position" dời lên 4 m, RESUME lên 3 m;
     *    KÉO icon một ô thả lên ô đã mở khác để đổi chỗ, thả trượt thì về chỗ 0,1 s (OnEndDragFailed).
     * Chạm nền / RESUME là đóng. cb() khi đội đổi.
     */
    function switchMember(host, id, cb) {
        var p = open(host, 'switchmemberpopup', { effect: false });
        var tc = p.find('BattleTeamContainer'), cand = p.find('CandidateContainer');
        var swap = MHProfile.team().indexOf(id) >= 0, changed = false, busy = false, drag = null, i;
        var candIc = MHLayout.find(cand, 'NewMonsterIcon (4)'), it = MHLayout.find(cand, 'InstructorText');
        var rb = p.find('bg (1)/resumeBtn');
        var ics = [], zs = [], home = [];
        for (i = 0; i < 4; i++) {
            ics.push(MHLayout.find(tc, i ? 'NewMonsterIcon (' + i + ')' : 'NewMonsterIcon'));
            zs.push(MHLayout.find(tc, i ? 'NewDropZone (' + i + ')' : 'NewDropZone'));
            home.push(ics[i].getPosition());
            var dz = MHLayout.find(tc, i ? 'DropZone (' + i + ')' : 'DropZone');
            if (dz) dz.setVisible(false);
        }
        if (swap) {
            candIc.setVisible(false);
            MHLayout.setText(it, B.loc('SWITCH_MEMBER_POS'));
            it.setPositionY(it.getPositionY() + 400);
            if (rb) rb.setPositionY(rb.getPositionY() + 300);
        } else {
            MHLayout.setText(it, B.loc('SWITCH_MONSTER_TEXT'));
            icon(candIc, id, { level: true, candy: true });
        }
        function draw() {
            var team = MHProfile.team();
            for (var k = 0; k < 4; k++) {
                var ic = ics[k], z = zs[k], open1 = MHProfile.slotOpen(k);
                ic.setPosition(home[k]);
                if (z) {
                    z.setPosition(home[k].x, home[k].y - 6);
                    MHLayout.find(z, 'LockPos').setVisible(!open1);
                    MHLayout.find(z, 'bg').setVisible(open1);
                    MHLayout.setText(MHLayout.find(z, 'LockPos/unlockArea'), MHRules.slotPrice(k) + ' <sprite=0>');
                }
                ic.setVisible(open1 && !!team[k]);
                if (open1 && team[k]) icon(ic, team[k], { level: true, candy: true });
            }
        }
        draw();
        function close() {
            if (p.closed) return;
            p.close();
            if (changed && cb) cb();
        }
        /** Ô đội dưới điểm chạm (vùng thả NewDropZone 215 x 291 quanh ô), -1 nếu không trúng. */
        function slotAt(pt) {
            var lp = tc.convertToNodeSpace(pt);
            for (var k = 0; k < 4; k++) if (Math.abs(lp.x - home[k].x) <= 107 && Math.abs(lp.y - home[k].y + 6) <= 145) return k;
            return -1;
        }
        p.bind({ OnBackgroundClicked: function () { if (!busy) close(); } });
        for (i = 0; i < 4; i++) (function (k) {
            var pick = function () {
                if (swap || busy) return;
                if (!MHProfile.slotOpen(k)) { B.toast('This slot is locked'); return; }
                if (MHProfile.team()[k] === id) { close(); return; }
                MHProfile.setMember(k, id);
                changed = true;
                busy = true;
                var to = cand.convertToNodeSpace(tc.convertToWorldSpace(home[k]));
                var back = tc.convertToNodeSpace(cand.convertToWorldSpace(candIc.getPosition()));
                candIc.runAction(cc.moveTo(0.3, to).easing(cc.easeQuadraticActionOut()));
                if (ics[k].isVisible()) ics[k].runAction(cc.moveTo(0.3, back).easing(cc.easeQuadraticActionOut()));
                p.node.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { busy = false; close(); })));
            };
            p.on(ics[k], pick);
            p.on(zs[k], pick, { rect: [0, 0, 215, 291] });
        })(i);
        // kéo đổi chỗ (chỉ chế độ swap): chạm bắt đầu như nút, kéo quá 18 px thì thành kéo (scrollOver)
        p.scope.drag = {
            scrollOver: true,
            began: function (pt) {
                if (!swap || busy) return false;
                var k = slotAt(pt);
                if (k < 0 || !ics[k].isVisible()) return false;
                var lp = tc.convertToNodeSpace(pt);
                drag = { k: k, dx: home[k].x - lp.x, dy: home[k].y - lp.y, z: ics[k].getLocalZOrder() };
                ics[k].setLocalZOrder(5000);
                MHLayout.restamp(ics[k], -2);   // gốc OnBeginDrag: z - 2, nổi trên mọi ô
                return true;
            },
            moved: function (pt) {
                if (!drag) return;
                var lp = tc.convertToNodeSpace(pt);
                ics[drag.k].setPosition(lp.x + drag.dx, lp.y + drag.dy);
            },
            ended: function (pt, cancel) {
                if (!drag) return;
                var d = drag, k = d.k, j = cancel ? -1 : slotAt(pt);
                drag = null;
                ics[k].setLocalZOrder(d.z);
                MHLayout.restamp(ics[k]);
                if (j < 0 || j === k || !MHProfile.slotOpen(j)) {
                    ics[k].runAction(cc.moveTo(0.1, home[k]));
                    return;
                }
                MHProfile.setMember(j, MHProfile.team()[k]);
                changed = true;
                busy = true;
                ics[k].runAction(cc.moveTo(0.15, home[j]));
                if (ics[j].isVisible()) ics[j].runAction(cc.moveTo(0.3, home[k]).easing(cc.easeQuadraticActionOut()));
                p.node.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
                    busy = false;
                    if (!p.closed) draw();
                })));
            }
        };
        p.onBack = function () { if (!busy) close(); };
        return p;
    }

    // ------------------------------------------------------------------ gem free (ad)
    /** Đảo gem (tab BATTLE) hiện khi còn lượt trong ngày, hết hồi 3 phút VÀ có sẵn video (SpecialOfferScrollElement.IsAdsAvailable). */
    function freeGemOn() { return adState('gem') === 'ready'; }
    /**
     * Gem free qua video (bộ đếm MHAdShop 'gem': 8 lượt/ngày, hồi 3 phút, bonus +50 ở lượt 4 / 8). o = {island, layer, onHide(),
     * onDone(got)}:
     *  - island (GemIslandBehavior.OnGemIslandClicked): không sẵn sàng thì "Sorry, the free gem offer has ended..." + ẩn đảo
     *    (onHide); có thì thoại mời tầng 1 mặt Offer (nháy mắt), một nút chỉ có icon video <sprite=2>, không có nút từ chối
     *    (chạm nền là thôi), bấm nút mới xem video.
     *  - thẻ Shop / BuyGemPopup: xem ngay (watchFor): BlackCover ngay dưới thoại SUCCESS tầng layer + 1 "You've watched a video
     *    and received N <sprite=0>!" — OK hay chạm nền đều nhận (+N gem bay, sfx_buy_gem). Bỏ ngang: hồi, không trừ lượt.
     */
    function freeGem(host, o) {
        o = o || {};
        var layer = o.layer || 0;
        function done(got) { if (o.onDone) o.onDone(got || 0); }
        function watch() {
            var n0 = MHProfile.freeGemAmount();
            watchFor(host, 'gem', {
                layer: layer,
                text: function () { return B.loc('WATCHED_ADS_FOR_GEM', n0); },
                grant: function () {
                    // lượt đã trừ trong watchFor (MHAdShop.use) -> chỉ cộng gem của lượt vừa xem
                    MHProfile.addGems(n0);
                    // CallbackReceiveSingleReward: gem bay từ giữa màn, số viên = số gem (tối đa 12)
                    if (host.gemFly) host.gemFly(null, n0); else refreshTop(host);
                    done(n0);
                },
                onEnd: function (ok) { if (!ok) done(0); }
            });
        }
        if (!o.island) { watch(); return; }
        if (!freeGemOn()) {
            B.dialog(host, { text: 'Sorry, the free gem offer has ended. Please come back later!', ok: 'OK', layer: 1 });
            if (o.onHide) o.onHide();
            return;
        }
        var dp = B.dialog(host, { text: B.loc('WATCHADS_FOR_GEM_OFFER', MHProfile.freeGemAmount()), ok: '<sprite=2>', mood: 2, layer: 1,
                                  onOk: watch });
        islandChip(dp);
    }
    /**
     * ĐỢT 16 mục 8 (thoại đảo gem "Watch a video and receive 20" thiếu hạn mức như khay FREE GEMS): chip "n/8 TODAY" (chung bộ
     * đếm 'gem') ngay dưới nút video của thoại, nút nhích lên ISLE_UP cho chip lọt lòng bóng (đáy chip cách đáy bóng ~48).
     */
    var ISLE_UP = 16, ISLE_CHIP_W = 200, ISLE_CHIP_GAP = 34;
    function islandChip(dp) {
        var db = dp.find('dialogBg'), btn = dp.find('dialogBg/confirmBtn');
        if (!db || !btn) return;
        btn.setPositionY(btn.getPositionY() + ISLE_UP);
        var cp = todayChip(ISLE_CHIP_W);
        cp.text.setText(MHAdShop.used('gem') + '/' + MHAdShop.max('gem') + ' TODAY');
        cp.node.setPosition(btn.getPositionX(), btn.getPositionY() - 52 - ISLE_CHIP_GAP);
        db.addChild(cp.node, btn.getLocalZOrder());
        MHLayout.restamp(cp.node);
        MHLayout.popIn(cp.node, MH_FX.body0 + MH_FX.step * 2, { from: 0.5 });
    }

    return {
        watchFor: watchFor, adWidget: adWidget, adCard: adCard, adDock: adDock, adState: adState, itemFly: itemFly, CARD_X: CARD_X,
        icon: icon, lvUp: lvUp, usd: usd, tierColor: tierColor,
        buyItem: buyItem, buyGem: buyGem, outOfGem: outOfGem, zoneInfo: zoneInfo, monsterInfo: monsterInfo,
        switchMember: switchMember, freeGem: freeGem, freeGemOn: freeGemOn, skillText: skillText,
        infoHead: infoHead, elementDetail: elementDetail, upgradeText: upgradeText, levelLine: levelLine, priceText: priceText, open: open,
        LOCKED: LOCKED
    };
})();
