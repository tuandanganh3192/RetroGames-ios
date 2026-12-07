// FILE: src/jsGames/MonsterHunter/MHMonsterShop.js
/**
 * MHMonsterShop — shop quái đầu tab SHOP, theo MonsterShopItemManager / BuyMonsterPopupManager / MonsterIncrementEffect gốc:
 *   card(node, id, slot)    thẻ quái (MonsterShopItemManager.Init): tên, hạng (chữ + nền màu hạng), hình, vòng kẹo (đã bắt:
 *                           kẹo / Candytoup màu hạng; chưa bắt: rỗng), giá "N<sprite=0>" trắng, thiếu gem thì đỏ
 *   cardColor(node)         OnGemQuantityChanged: CHỈ đổi màu giá theo giá hiện tại của ô — chữ giá giữ số cũ tới lần dựng
 *                           thẻ sau (đóng BuyMonsterPopup đã mua, đổi khung), đúng như gốc
 *   buy(host, id, slot, o)  BuyMonsterPopup tầng 0: mua từng con, popup KHÔNG tự đóng; o.onClose(bought) khi đóng
 *   recover(parent, at, z)  SkillBtnRecoverEffect tại tâm node `at` (HighlightNewItem của thẻ)
 * Luật (giá, khung 8 giờ, rút loài) ở MHRules / MHProfile.mshop*.
 */
var MHMonsterShop = (function () {
    var B = MHBattlePopups;
    var PULSE_TAG = 7321, FLY_Z = 1200;
    // BuyMonsterPopup gốc nằm sẵn trong StartScene (dùng lại một bản suốt cảnh): loài CHƯA bắt không ghi đè dòng cấp
    // (MonsterInfoIconSection.UpdateData chỉ ghi khi IsCaught) nên còn chữ của lần mở trước, lần đầu là chữ mẫu prefab
    // (máy gốc: "LV 2 (Lv.3 req: 1/3 Theramon)" cạnh Crystamew Blue chưa bắt) — lỗi gốc, đã sửa: chưa bắt thì để trống.

    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }
    function center(at, parent) { return parent.convertToNodeSpace(at.convertToWorldSpace(cc.p(0, 0))); }

    function card(node, id, slot) {
        var mon = MHData.monsters[id], sw = MHLayout.find(node, 'Monster/scaleWrapper');
        MHLayout.setText(MHLayout.find(node, 'monsterNameText'), mon.name);
        var tb = MHLayout.find(sw, 'TierBg');
        if (tb && tb._vis) MHArt.tint(tb._vis, MHLobbyPopups.tierColor(mon.tier));
        MHLayout.setText(MHLayout.find(tb, 'TierText'), MHRules.TIER_NAME[mon.tier]);
        B.setSprite(MHLayout.find(sw, 'monster'), 'PokemonCollection/' + id);
        B.fitMon(MHLayout.find(sw, 'monster'), id);
        var gb = MHLayout.find(sw, 'candyBarGrayBg');
        if (gb && gb._vis) MHArt.tint(gb._vis, B.tierBg(mon.tier));
        var bar = MHLayout.find(sw, 'candyBarProgress');
        if (bar && bar._vis && bar._vis.setPercentage) {
            if (MHProfile.isCaught(id)) {
                var need = MHProfile.levelUpCost(id).candy;
                bar._vis.setPercentage(100 * Math.max(0, Math.min(1, MHProfile.candy(id) / Math.max(1, need))));
                MHArt.tint(bar._vis, MHLobbyPopups.tierColor(mon.tier));
            } else bar._vis.setPercentage(0);
        }
        node._ms = { id: id, slot: slot };
        MHLayout.setText(MHLayout.find(node, 'price'), MHProfile.mshopPrice(id, slot) + '<sprite=0>');
        cardColor(node);
    }
    function cardColor(node) {
        var t = MHLayout.find(node, 'price'), m = node._ms;
        if (!t || !t._txt || !m) return;
        t._txt.setTextColor(MHProfile.gems() < MHProfile.mshopPrice(m.id, m.slot) ? MHData.colors.outOfGemTextColor : '#ffffffff');
    }
    function recover(parent, at, z) {
        var p = center(at, parent);
        MHUpgrade.FX.recover(parent, p.x, p.y, z);
    }

    // ------------------------------------------------------------------ BuyMonsterPopup
    function buy(host, id, slot, o) {
        o = o || {};
        var p = MHLobbyPopups.open(host, 'buymonsterpopup', { layer: 0, spawn: true });
        var mon = MHData.monsters[id], bg = p.find('bg');
        var full = MHLayout.find(bg, 'MonsterFullInfo'), info = MHLayout.find(full, 'TierAndInfo');
        var ic = MHLayout.find(full, 'NewMonsterIcon'), sw = MHLayout.find(ic, 'scaleWrapper');
        var btn = MHLayout.find(bg, 'BuyButton'), btnMon = MHLayout.find(btn, 'MonsterItem/scaleWrapper/monster');
        var tmpl = MHLayout.find(full, 'flyingMonsterItem'), lt = MHLayout.find(info, 'levelSkillInfoText (1)');
        var ics = ic.getScaleX(), bought = 0, flyers = [], inc = null;
        // MonsterIncrementEffect.Init: Candytoup theo cấp lúc mở (vòng kẹo, chữ lúc đổ kẹo đều chia số này)
        var req = MHProfile.levelUpCost(id).candy, maxLv = MHProfile.levelUpCost(id).max;
        // MonsterInfoIconSection.Init(id, enableProgressText true, enableCaughtInfo true)
        MHLobbyPopups.icon(ic, id, { level: false, candy: true, progress: true });
        MHLobbyPopups.infoHead(info, id);
        function updateData() {
            MHLayout.setText(MHLayout.find(info, 'upgradeAvailableText'), MHLobbyPopups.upgradeText(id));
            MHLayout.setText(lt, MHProfile.isCaught(id) ? MHLobbyPopups.levelLine(id) : '');
        }
        updateData();
        B.setSprite(btnMon, 'PokemonCollection/' + id);
        p.text('bg/BuyButton/Desc', 'Buy 1 ' + mon.name);
        function price() { MHLobbyPopups.priceText(MHLayout.find(btn, 'priceText'), MHProfile.mshopPrice(id, slot)); }
        price();

        // vòng + chữ kẹo của icon lớn (PkmIconManager.candyBar / candyText)
        var bar = MHLayout.find(sw, 'candyBarProgress'), txt = MHLayout.find(sw, 'progressText');
        function setBar(f) { if (bar && bar._vis && bar._vis.setPercentage) bar._vis.setPercentage(100 * Math.max(0, Math.min(1, f))); }
        function setTxt(s) { if (txt && txt._ct !== s) { txt._ct = s; MHLayout.setText(txt, s); } }

        /**
         * CreateFlyingObject(vị trí quái trên nút, 1, không hiện số): bản sao flyingMonsterItem (x1,425; z thế giới -1,2: nổi
         * trên nút Buy lẫn nút đóng — đặt thẳng vào khung bg, z trên mọi nút), đứng 0,2 s đè lên quái của nút rồi DOJump tới
         * quái của icon lớn: cao Random(2, 3,5) m, 1 nhịp, 0,5 s. DOJump bản DOTween cũ (khớp video gem bay của bản gốc):
         * Sequence ease OutQuad -> e = OutQuad(t/D); vị trí = Lerp(đầu, đích, e) + nhảy h x 4e(1 - e) — vọt qua icon rồi rơi xuống.
         */
        var icMon = MHLayout.find(sw, 'monster');
        function fly() {
            var f = MHLayout.build(tmpl._def);
            f.setVisible(true);
            var num = MHLayout.find(f, 'numberText');
            if (num) num.setVisible(false);
            B.setSprite(f, 'PokemonCollection/' + id);
            bg.addChild(f, FLY_Z);
            var s = center(btnMon, bg), e = center(icMon, bg);
            f.setPosition(s);
            flyers.push({ n: f, t: -0.2, sx: s.x, sy: s.y, ex: e.x, ey: e.y, h: 200 + Math.random() * 150 });
        }
        /**
         * Hết nhịp nhảy: thu flyer, sfx_rightGes, SkillBtnRecoverEffect ở quái icon lớn; SetIncrement(1, 0,3 s, x1,07): icon
         * phình 0,15 s rồi về 0,15 s; kẹo chạy từ (kẹo trong hồ sơ - 1) lên +1 trong 0,3 s — đang chạy dở thì chạy tiếp từ số
         * đang hiện tới đích cũ + 1 (bấm mua dồn: đích có thể vượt số kẹo thật, như gốc).
         */
        function land(fl) {
            fl.n.removeFromParent(true);
            MHSound.play('sfx_rightGes');
            if (p.closed) return;
            MHUpgrade.FX.recover(bg, fl.ex, fl.ey, FLY_Z + 10);
            ic.stopActionByTag(PULSE_TAG);
            ic.setScale(ics);
            var a = cc.sequence(oq(cc.scaleTo(0.15, ics * 1.07)), oq(cc.scaleTo(0.15, ics)));
            a.setTag(PULSE_TAG);
            ic.runAction(a);
            if (!inc) { var c0 = MHProfile.candy(id) - 1; inc = { cur: c0, start: c0, fin: c0 + 1, t: 0 }; }
            else { inc.start = inc.cur; inc.fin += 1; inc.t = 0; }
        }
        p.node.schedule(function (dt) {
            for (var i = flyers.length - 1; i >= 0; i--) {
                var fl = flyers[i];
                fl.t += dt;
                if (fl.t < 0) continue;
                var u = Math.min(1, fl.t / 0.5), e = 1 - (1 - u) * (1 - u);
                fl.n.setPosition(fl.sx + (fl.ex - fl.sx) * e, fl.sy + (fl.ey - fl.sy) * e + fl.h * 4 * e * (1 - e));
                if (u >= 1) { flyers.splice(i, 1); land(fl); }
            }
            if (!inc) return;
            inc.t += dt;
            if (inc.t < 0.3) {
                // Update: Lerp kẹo, vòng = kẹo / Candytoup, chữ "(int)kẹo/Candytoup" (không phóng to số như lúc đứng yên)
                inc.cur = inc.start + (inc.fin - inc.start) * inc.t / 0.3;
                setBar(req ? inc.cur / req : 1);
                setTxt(Math.floor(inc.cur) + '/' + req);
                return;
            }
            // xong: PkmIconManager.UpdateCandy(true, đích)
            var fin = inc.fin;
            inc = null;
            ic.setScale(ics);
            setBar(maxLv ? 1 : fin / Math.max(1, req));
            setTxt(maxLv ? 'MAX' : '<size=140%>' + fin + '</size>/' + req);
        }, 0);

        function close() {
            if (p.closed) return;
            inc = null;     // MonsterIncrementEffect.OnClosePopup: dừng đổ kẹo
            p.close();
        }
        p.bind({
            OnClickClosePopup: close,
            // OnClickBuy: đủ gem -> trừ gem, kẹo bay, +1 kẹo, +1 lượt mua ô (giá mới), cập nhật dòng cấp, sfx_buy_confirm;
            // thiếu -> thoại hết gem tầng 1 + sfx_not_enough_gem
            OnClickBuy: function () {
                var r = MHProfile.mshopBuy(id, slot);
                if (!r.ok) { MHLobbyPopups.outOfGem(host, r.price, 1); return; }
                bought++;
                if (host.refreshTop) host.refreshTop();
                fly();
                price();
                updateData();
                MHSound.play('sfx_buy_confirm');
            }
        });
        MHLobbyPopups.elementDetail(p, info, id, bg);
        p.onBack = close;
        // wow 05/11 (MH_FX): nút mua bung rồi thở (icon quái giữ tỉ lệ gốc cho nhịp đổ kẹo)
        MHLayout.popBreathe(btn, MH_FX.body0 + MH_FX.step, MH_FX.breatheSoft);
        // ClosePopup: đã mua thì báo (event 1: thẻ shop dựng lại) — cả khi popup đóng vì đổi tab (nút "+" thanh gem)
        var prev = p.onClose;
        p.onClose = function () { if (prev) prev(); if (o.onClose) o.onClose(bought); };
        return p;
    }

    return { card: card, cardColor: cardColor, buy: buy, recover: recover };
})();
