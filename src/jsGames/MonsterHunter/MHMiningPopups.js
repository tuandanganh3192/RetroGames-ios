// FILE: src/jsGames/MonsterHunter/MHMiningPopups.js
/**
 * MHMiningPopups — popup trận Mining của Monster Catch, dựng từ prefab gốc:
 *   dialog(L, parts)  TourDialogPopup (tầng 1): khung centerDialog rơi xuống + punch, chữ gõ 60 ký tự/giây (gốc TMP in
 *                     hoa; anh 09/11: viết thường theo câu cho dễ đọc),
 *                     các phần do MHMining.Dialog chạy (vào trận / ngất / quay về / ra sân); xong thì đóng (punch, bay lên).
 *                     Trả {tick(dt)}: L gọi mỗi khung, false = đã đóng.
 *   change(L)         ChangeMonsterPopup (tầng 2, mở không hiệu ứng): quái đối thủ (hiện tại / kế) + ô hệ rút gọn, 4 ô đội
 *                     (ngất = đỏ, không chọn được), ô đang chọn: hình quái phóng 1,2 + mũi tên; CHANGE / CANCEL hoặc CHOOSE.
 *   gameOver(L, win)  TournamentGameoverPopup (tầng 2): WIN — "RANK n"/"UNRANKED" REWARD, số gem, x2 GEMS qua video, NEXT
 *                     MINE; LOSE — tips, RETRY; HOME. Nhạc endgameMusic (playSceneMusic).
 * Lỗi gốc đã sửa: gem thưởng thắng cộng sau 1 s trong coroutine của popup — bấm HOME / NEXT MINE trước 1 s là mất thưởng;
 * clone cộng hồ sơ ngay lúc mở, hiệu ứng gem bay vẫn chạy ở giây thứ 1 như gốc.
 */
var MHMiningPopups = (function () {
    var B = MHBattlePopups, P = MHProfile, T = MHTour, F = MHLayout.find;
    var ADS_WAIT = 'Wait a second to load ads.';

    // ------------------------------------------------------------------ TourDialogPopup
    /** Câu thoại viết thường theo câu: từ IN HOA (>= 2 chữ cái) -> thường, đầu câu hoa chữ đầu; tên quái giữ nguyên. */
    function sentence(t) {
        var start = true;
        return String(t).split(' ').map(function (w) {
            var L = w.replace(/[^A-Za-z]/g, ''), out = w;
            if (L.length >= 2 && L === L.toUpperCase()) out = w.toLowerCase();
            if (start) out = out.replace(/[A-Za-z]/, function (ch) { return ch.toUpperCase(); });
            if (w) start = /[.!?]["')]*$/.test(w);
            return out;
        }).join(' ');
    }
    function dialog(L, parts) {
        var p = L.pushPopup(new MHLayout.Popup(L, 'tourdialogpopup', { layer: 1 }));
        var tt = new MHTutorial.TeleType(p.find('centerDialog/dialogText (1)'), 60);
        var d = L.b.dialog(parts), seen = -1;
        function show() {
            if (seen === d.n) return;
            seen = d.n;
            // anh 09/11 (BRIEF_0911 mục 5): thoại viết thường theo câu, không IN HOA cả câu (gốc TMP uppercase)
            tt.set(sentence(d.text));
        }
        show();
        p.onBack = function () {};
        return {
            tick: function (dt) {
                if (p.closed) return false;
                if (!d.update(dt)) { p.close(); return false; }
                show();
                return true;
            }
        };
    }

    // ------------------------------------------------------------------ ChangeMonsterPopup
    // reskin 09/11: quái trong thẻ vuông (lòng thẻ 180 x 214 trừ ô hệ dưới) / trong vòng chân dung đối thủ; bước thẻ
    var CM_FIT = [150, 124], CM_FOE = [92, 88], CM_STEP = 196;
    /** Co hình quái (ảnh _vis của node) cho vừa khung [w, h] đơn vị thiết kế, giữ tỉ lệ ảnh. */
    function fit(node, id, box) {
        var v = node && node._vis, z = MHArt.size('PokemonCollection/' + id), a = MHArt.axes('PokemonCollection/' + id);
        if (!v || !a || !(z.w > 0)) return;
        var k = Math.min(box[0] / (z.w * Math.abs(v.getScaleX()) / a[0]), box[1] / (z.h * Math.abs(v.getScaleY()) / a[1]));
        v.setScale(v.getScaleX() * k, v.getScaleY() * k);
    }
    function setSprite(node, name) {
        if (!node) return;
        var ss = node._def && node._def.ss;
        if (node._vis) node._vis.removeFromParent(true);
        var sp = MHArt.sprite(name, ss);
        node.addChild(sp, 0);
        node._vis = sp;
        MHLayout.restamp(sp);
    }
    /**
     * Đợt 15 (ảnh máy v53 0911e: bấm ô hệ -> bảng hệ của nhóm ô hệ nằm DƯỚI hàng CANCEL / CHANGE, thò ra ngoài khung; vùng chạm
     * bảng gốc 2630 x 2626 nuốt mọi chạm nên bấm thẻ khác không chọn được): MỘT bảng hệ chung mcEleBox (con statisticContent,
     * z trên nút / thẻ / dải). Ô hệ đội -> bảng trên hàng thẻ (y gốc trong layout); ô hệ đối thủ -> ngay dưới dải OPPONENT
     * (CM_EB_FOE_Y). Chạm bất kỳ đâu ngoài bảng (scope.watch, lúc nhấn): đóng bảng và chạm vẫn đi tiếp xuống thẻ / ô hệ / nút
     * -> chọn quái, CHANGE như khi bảng đóng; chạm lại đúng ô vừa mở = đóng; chạm trong bảng = đóng. Không có mcEleBox (layout
     * gốc): giữ hộp chi tiết từng nhóm như gốc.
     */
    var CM_EB_FOE_Y = 65;
    function eleBox(p, c) {
        var box = F(c, 'mcEleBox');
        if (!box) return null;
        var o = { key: null, again: null }, y0 = box.getPositionY();
        function hide() { box.setVisible(false); o.key = null; }
        o.show = function (k, key, foe) {
            if (o.again === key) return;
            var chip = F(box, 'mcEleChip'), t = F(chip, 'mcEleChipText');
            if (chip && chip._vis) MHArt.tint(chip._vis, MHData.eleBg[k]);
            MHLayout.setText(t, MHRules.ELE_TEXT[k]);
            if (t && t._txt) t._txt.setTextColor(MHData.eleText[k]);
            // bảng rộng: khắc / kháng mỗi thứ một dòng (gốc cách 1 dòng trống trong hộp hẹp)
            MHLayout.setText(F(box, 'mcEleText'), MHRules.elementDetail(k).replace('\n\n', '\n'));
            box.setPositionY(foe ? CM_EB_FOE_Y : y0);
            box.setVisible(true);
            o.key = key;
        };
        hide();
        p.scope.watch = {
            began: function (pt) {
                o.again = null;
                if (!box.isVisible()) return;
                var v = box._vis;
                if (v && cc.rectContainsPoint(v.getBoundingBox(), box.convertToNodeSpace(pt))) return;
                o.again = o.key;
                hide();
            }
        };
        // chạm trong bảng: đóng (đăng ký SAU CÙNG: nút đăng ký sau được xét trước)
        o.bind = function () { p.on(box, hide, { press: false }); };
        return o;
    }
    /**
     * ElementInfoManager.Init(dữ liệu quái, rút gọn): ô hệ 1 / 2 (hệ 9 ẩn), nền / chữ theo màu hệ, chữ NOR/FIR/...; chạm ô ->
     * hộp chi tiết (tên hệ đầy đủ + khắc / kháng), chạm đâu cũng đóng hộp (vùng chạm hộp phủ cả popup). eb = bảng hệ chung
     * (đợt 15) thì dùng nó thay hộp của nhóm. Đợt 15 mục 3: 2 ô hệ nằm cạnh nhau một hàng (layout), quái 1 hệ thì ô hệ 1 về
     * giữa (x 0) — popup về pool giữ chỗ cũ nên đặt lại cả 2 chiều mỗi lần.
     */
    function elements(p, el, id, boxes, eb, key, foe) {
        if (!el) return;
        var mon = MHData.monsters[id], box = eb ? null : F(el, 'detail box');
        if (eb && F(el, 'detail box')) F(el, 'detail box').setVisible(false);
        function pill(n, k, tn, short) {
            if (!n) return;
            var on = k !== undefined && k < 9;
            n.setVisible(on);
            if (!on) return;
            if (n._vis) MHArt.tint(n._vis, MHData.eleBg[k]);
            var t = F(n, tn);
            MHLayout.setText(t, short ? MHRules.ELE_SHORT[k] : MHRules.ELE_TEXT[k]);
            if (t && t._txt) t._txt.setTextColor(MHData.eleText[k]);
        }
        pill(F(el, 'elementBg'), mon.ele[0], 'elementText', true);
        pill(F(el, 'elementBg2'), mon.ele[1], 'elementText2', true);
        var b1 = F(el, 'elementBg'), dual = mon.ele[1] !== undefined && mon.ele[1] < 9;
        if (b1 && b1._def) b1.setPositionX(dual ? (b1._def.p || [0, 0])[0] : 0);
        if (box) box.setVisible(false);
        function detail(k, j) {
            if (k === undefined || k >= 9) return;
            if (eb) { eb.show(k, key + j, foe); return; }
            if (!box) return;
            pill(F(box, 'elementBg (1)'), k, 'elementText', false);
            MHLayout.setText(F(box, 'detail text'), MHRules.elementDetail(k));
            box.setVisible(true);
        }
        p.on(F(el, 'elementBg'), function () { detail(mon.ele[0], 0); }, { press: false });
        p.on(F(el, 'elementBg2'), function () { detail(mon.ele[1], 1); }, { press: false });
        // hộp chi tiết (z -2, vùng chạm phủ popup) đăng ký SAU CÙNG: nút đăng ký sau được xét trước
        if (box) boxes.push(function () { p.on(box, function () { box.setVisible(false); }, { press: false }); });
    }
    /**
     * ChangeMonsterPopupManger.Init: A (nút HUD) / B1 (đội ngất: chọn quái kế, một nút CHOOSE) / B2 (đối thủ ngất: hiện quái kế
     * của đối thủ). Ô đội: ParticipantBehavior (hình, ô hệ rút gọn, ngất = đỏ và không bấm được; SetFocus = localScale hình quái
     * (tk2dSprite monster) 1,2 / 1 + bật chosenIndicator nhấp nhô — ô hệ và mũi tên không phóng). Nút: MHMining.changeConfirm -> mở hội thoại (tầng 1) TRƯỚC khi đóng popup này.
     */
    function change(L) {
        var b = L.b, r = b.changeInit(), team = b.sides.t.parts, i;
        var p = L.pushPopup(new MHLayout.Popup(L, 'changemonsterpopup', { layer: 2 }));
        var c = p.find('frame/statisticContent'), rs = !!F(c, 'mcFoeStrip');
        // reskin 09/11 (mockup gen/fb0911/mine_mock.png): MỘT ruy băng CHANGE MONSTER, dải OPPONENT, thẻ vuông dàn giữa
        if (rs) {
            MHLayout.setText(F(c, 'enemyTitle'), r.kind === 'B2' ? 'NEXT\nOPPONENT' : 'OPPONENT');
            MHLayout.setText(F(c, 'teamTitle'), r.kind === 'B1' ? 'CHOOSE YOUR NEXT MONSTER' : 'CHOOSE YOUR MONSTER');
        } else {
            MHLayout.setText(F(c, 'enemyTitle'), r.kind === 'B2' ? "OPPONENT'S NEXT MONSTER" : "OPPONENT'S MONSTER");
            MHLayout.setText(F(c, 'teamTitle'), r.kind === 'B1' ? 'CHOOSE YOUR NEXT MONSTER' : 'DO YOU WANT TO CHANGE YOUR MONSTER?');
        }
        var em = F(c, 'enemyMonster'), boxes = [], eb = eleBox(p, c);
        if (r.enemy) {
            setSprite(F(em, 'enemymonsterSprite'), 'PokemonCollection/' + r.enemy.id);
            if (rs) fit(F(em, 'enemymonsterSprite'), r.enemy.id, CM_FOE);
            elements(p, F(em, 'ENEMYelements'), r.enemy.id, boxes, eb, 'e', true);
        }
        var ws = [];
        function focus(k) {
            for (var j = 0; j < ws.length; j++) {
                var w = ws[j];
                if (!w) continue;
                var on = j === k, ms = F(w, 'monsterSprite');
                if (ms) ms.setScale(on ? 1.2 : 1);
                var cs = F(w, 'chosenSprite');
                if (cs) cs.setVisible(on && !rs);
                // reskin: thẻ chọn sáng viền vàng (mcGlow nhuộm hổ phách, thở) + thẻ phóng nhẹ
                var gl = F(w, 'mcGlow');
                if (gl) {
                    gl.setVisible(on);
                    gl.stopAllActions();
                    gl.setOpacity(255);
                    if (on) gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 140), cc.fadeTo(0.5, 255))));
                    w.setScale(on ? 1.06 : 1);
                }
            }
        }
        for (i = 0; i < 4; i++) {
            var w = F(c, 'teamParticipants/' + (i ? 'monster (' + i + ')' : 'monster'));
            if (!w) { ws.push(null); continue; }
            if (i >= team.length) { w.setVisible(false); ws.push(null); continue; }
            var pt = team[i], dead = pt.cur < 1, ms = F(w, 'monsterSprite');
            w.setVisible(true);
            setSprite(ms, 'PokemonCollection/' + pt.id);
            if (rs) {
                fit(ms, pt.id, CM_FIT);
                // dàn thẻ giữa theo số quái đội (4 chỗ gốc -196 x ...)
                w.setPositionX((i - (team.length - 1) / 2) * CM_STEP);
                var gl0 = F(w, 'mcGlow');
                if (gl0) MHArt.tint(gl0._vis || gl0, '#ffc53dff');
            }
            if (ms && ms._vis) MHArt.tint(ms._vis, dead ? '#ff0000ff' : '#ffffffff');
            ws.push(w);
            (function (k, fainted) {
                p.on(w, function () {
                    if (fainted) return;
                    if (b.changePick(r, k)) focus(k);
                });
            })(i, dead);
            // ô hệ nằm trước ô quái (z -1): đăng ký sau để được xét trước
            elements(p, F(w, 'elements'), pt.id, boxes, eb, 't' + i, false);
        }
        focus(r.focus);
        var one = r.kind === 'B1';
        p.show('frame/statisticContent/OneButton', one);
        p.show('frame/statisticContent/TwoButtons', !one);
        function confirm(cancel) {
            if (p.closed) return;
            var parts = b.changeConfirm(r, cancel);
            if (parts) L.openDialog(parts);
            p.close();
        }
        p.bind({
            OnChangeBtnClicked: function () { confirm(false); },
            OnCancelBtnClicked: function () { confirm(true); }
        });
        for (i = 0; i < boxes.length; i++) boxes[i]();
        if (eb) eb.bind();
        p.onBack = function () {};
        return p;
    }

    // ------------------------------------------------------------------ TournamentGameoverPopup
    /**
     * Init: thắng/thua; MultipleGemBtn khi có video; nhạc endgameMusic lặp. Thua: sfx_lose. Thắng: sfx_win2, thưởng = gem đảo
     * vừa hạ, "x2 GEMS (get 2N)", tiêu đề "RANK n" / "UNRANKED", lên hạng + cờ 5 (MHTour.win); 1 s sau gem toả từ số thưởng
     * (+2 m) bay về GemBar của popup + sfx_buy_gem. x2: BlackCover tầng 3, xem hết -> ẩn nút, thêm một lần thưởng (gem bay từ
     * số thưởng). HOME -> sảnh; NEXT MINE / RETRY -> chơi tiếp ngay trong màn (đối thủ theo tournamentBattleInfo hiện tại).
     */
    function gameOver(L, win) {
        var p = L.pushPopup(new MHLayout.Popup(L, 'tournamentgameoverpopup', { layer: 2 })), cover = null, reward = 0;
        MHLayout.fitLayouts(p.node, L.hy);
        var c = p.find('frame (1)/Content'), wc = F(c, 'WinContent'), lc = F(c, 'LoseContent');
        var qText = F(wc, 'rewardQuantityText'), mBtn = F(wc, 'MultipleGemBtn');
        var bar = p.find('layout/GemBar (1)');
        function gemText(n) { MHLayout.setText(F(bar, 'GemQuantity'), String(n)); }
        var gem = new MHRewardBall.GemBar({ stage: L.stage, gemBar: bar, topZ: p.z + 2, _setGems: gemText });
        L.popGem = gem;
        if (wc) wc.setVisible(win);
        if (lc) lc.setVisible(!win);
        if (mBtn) mBtn.setVisible(B.adReady());
        // SoundManager.Play(endgameMusic, loop): crossin 1 s, phát lại từ đầu ở mức nhạc hiện tại
        MHSound.fadeInMusic('battle', MHSound.volume(), 1);
        if (!win) {
            gemText(P.gems());
            MHSound.play('sfx_lose');
        } else {
            MHSound.play('sfx_win2');
            var w = T.win();
            reward = w.reward;
            var rs = !!F(wc, 'mcRewardBox');
            MHLayout.setText(qText, (rs ? '+' : '') + reward);
            MHLayout.setText(F(mBtn, 'multipleGemText'), 'x2 GEMS\n<size=75%>(get ' + reward * 2 + '<sprite=0>)');
            // reskin 09/11: dòng "AREA a - RANK r" dưới ruy băng VICTORY!, chữ REWARD nằm trong ô thưởng
            MHLayout.setText(F(wc, 'rewardText'), rs ? 'AREA ' + T.area() + '  -  ' + w.title : '<size=60%>' + w.title + '</size>\nREWARD');
            // ReceiveBaseReward: WaitForSeconds(1) rồi AddGemIncrement + AddSmallNumOfGem — clone cộng hồ sơ ngay (lỗi gốc)
            P.addGems(reward);
            gemText(P.gems() - reward);
            p.node.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
                var at = L.stage.convertToNodeSpace(qText.convertToWorldSpace(cc.p(0, 0)));
                gem.add(cc.p(at.x + 200, at.y), reward, Math.max(reward, 7), 1.0, { applied: reward, z: p.z + 1 });
                MHSound.play('sfx_buy_gem');
            })));
        }
        function again() {
            L.leave(function () { L.restart(p); }, true);
        }
        p.bind({
            OnHomeBtnClicked: function () { L.exitToLobby(true); },
            OnNextBattleClicked: again,
            OnRetryBtnClicked: again,
            OnAdsMultiplyGemClicked: function () {
                if (!B.adReady()) { B.dialog(L, { text: ADS_WAIT, ok: 'OK', layer: 3 }); return; }
                cover = B.blackCover(L, MHLayout.layerZ(L, 3) - 1);
                B.rewarded(function (got, shown) {
                    if (!shown || p.closed) return;
                    if (cover) { cover.close(); cover = null; }
                    if (!got) return;
                    if (mBtn) mBtn.setVisible(false);
                    P.addGems(reward);
                    gem.add(qText, reward, Math.max(reward, 7), 1.0, { applied: reward, z: p.z + 1 });
                    MHSound.play('sfx_buy_gem');
                }, true);
            }
        });
        p.onBack = function () {};
        return p;
    }

    return { dialog: dialog, change: change, gameOver: gameOver };
})();
