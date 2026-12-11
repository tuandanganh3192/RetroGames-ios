// FILE: src/jsGames/MonsterHunter/MHSurvival.js
/**
 * MHSurvival — popup trong trận Challenge (lastScene 3 gốc) của Monster Catch, dựng từ prefab gốc:
 *   pause(L)         TourPausePopup (OpenPausePopupCmd gốc: lastScene 3 thì mở cái này thay PausePopup, cùng tầng 1):
 *                    RESUME, QUIT (thoại tầng 2), nút nhạc — không có trang thống kê. Chung trận Mine (MHMiningLayer): reskin
 *                    09/11 gọn như Pause đã duyệt + dải thông tin L.infoText() ("AREA a | RANK r | k/n"; Challenge: DAILY CHALLENGE)
 *   gameOver(L, e)   SurvivalGameoverPopup (tầng 1): thắng — sao màn, phần thưởng (CollectEffect), x2 GEMS qua video, NEXT
 *                    BATTLE; thua — hồi nửa đội qua video / cả đội bằng gem, RETRY; HOME
 *   collect(o)       CollectEffect: "+N icon" + các bản sao phần thưởng toả ra rồi bay lên mép trên màn
 * Gọi từ MHBattleLayer (opts.survival); thiếu tim mở MHChallenge.addHeart.
 */
var MHSurvival = (function () {
    var B = MHBattlePopups, P = MHProfile;
    var WHITE = '#ffffffff', BLACK = '#000000ff';
    var ITEM_TEXT = { 1: '<sprite=0>', 2: '<sprite=3>' };   // GameTools.itemToText (kẹo quái / loại 4: chuỗi rỗng)
    var STARS = ['star', 'star (1)', 'star (2)'];
    var ADS_WAIT = 'Wait a second to load ads.';

    function members(b) { var n = 0; for (var i = 0; i < 4; i++) if (b.member(i)) n++; return n; }
    /** InitStars: 3 sao, trừ 1 khi đội không còn đủ (numOfMyTeamMembers < số quái trong đội), trừ 1 khi đã hồi sinh. */
    function starCount(alive, team, revived) {
        var n = 3;
        if (alive < team) n--;
        if (revived) n--;
        return n;
    }
    /**
     * OnNextBattleClicked: màn kế (chỉ số + 1) còn trong bảng và chapter không lớn hơn -> {level} (Challenge, 5 tim);
     * không thì {zone: chapter - 1} (LoadPlaySceneCmd: trận Safari khu đó, không tim).
     */
    function nextBattle(level) {
        var S = MHData.survival, row = S[level], next = level + 1;
        if (next < S.length && S[next].ch <= row.ch) return { level: next };
        return { zone: row.ch - 1 };
    }

    // ------------------------------------------------------------------ TourPausePopup
    /**
     * TourPausePopupManager: Init = EssentialInit (có hiệu ứng; prefab không có contentObject: mở tức thì, đóng trượt lên)
     * + nút nhạc theo SoundManager.IsMuted. RESUME đóng; QUIT -> thoại tầng max(2, tầng + 1) "All unsaved progress..."
     * RESUME (không làm gì) / QUIT (và chạm nền) -> rời trận về sảnh; nút nhạc tắt/bật cả nhạc lẫn tiếng.
     */
    function pause(L) {
        var p = L.pushPopup(new MHLayout.Popup(L, 'tourpausepopup', { layer: 1 }));
        var music = p.find('frame/pauseContent/musicOnBtn');
        // reskin 09/11 (BRIEF_0911 mục 15, mockup gen/fb0911/mine_mock.png): popup gọn + một dải thông tin, loa tròn đá
        var info = p.find('frame/pauseContent/mcInfo'), rs = !!info;
        var SND = rs ? ['OfficialSpriteCollection2/mc_snd_on', 'OfficialSpriteCollection2/mc_snd_off']
                     : ['OfficialSpriteCollection/btn_sound_on', 'OfficialSpriteCollection/btn_sound_off'];
        if (info) MHLayout.setText(info, L.infoText ? L.infoText() : 'DAILY CHALLENGE');
        function look() { B.setSprite(music, P.music() ? SND[0] : SND[1]); }
        look();
        // wow 05/11 (MH_FX): biểu tượng bung, nút bung so le, RESUME thở
        var pcw = p.find('frame/pauseContent');
        MHLayout.popIn(MHLayout.find(pcw, 'topIcon'), MH_FX.body0 - 0.04, { from: 0.4 });
        MHLayout.stagger([MHLayout.find(pcw, 'musicOnBtn'), MHLayout.find(pcw, 'endgameBtn')], MH_FX.body0, MH_FX.step);
        MHLayout.popBreathe(MHLayout.find(pcw, 'resumeBtn'), MH_FX.body0 + MH_FX.step * 0.5);
        p.bind({
            OnResumeButtonClicked: function () { p.close(); },
            OnQuitButtonClicked: function () {
                // thoát qua quảng cáo chèn như hết ván (thêm 10/10, gốc QUIT không có quảng cáo)
                B.dialog(L, { text: 'All unsaved progress will be lost. Are you sure you want to quit?', ok: 'RESUME',
                              cancel: 'QUIT', back: 'ok', layer: 2, leave: true, onCancel: function () { L.exitToLobby(true); } });
            },
            OnMusicButtonClicked: function () {
                var on = !P.music();
                P.setMusic(on);
                P.setSound(on);
                if (on) MHSound.refreshMusic(); else MHSound.stopMusic();
                look();
            }
        });
        p.onBack = function () { p.close(); };
        return p;
    }

    // ------------------------------------------------------------------ CollectEffect
    /**
     * CollectEffect gốc (SignalManager.OpenCollectEffect): gốc ở spawn, chữ addText trắng "+N icon" ở spawn + (0, -0,2 m)
     * (trước phần thưởng), punch (0,2, 0,2) 0,7 s; SkillButtonRecoverEffect ở spawn; n bản sao phần thưởng (ObjectPool.Spawn
     * ngay tại spawn) toả DOMove tới spawn + insideUnitCircle x bán kính trong 0,25 s. 1 s sau: chữ DOMoveY tới spawn.y + 1 m
     * (1 s, InQuart) + DOFade 0,3 (1 s; xong thì gỡ cả hiệu ứng — nền đen Sprite8 không mờ theo), các bản sao DOMove tới đích
     * (Random 0,3-0,6 s, InQuart). 1,62 s: gỡ các bản sao, gọi cb.
     * o = {parent, x, y: spawn trong parent; q, n, r (px), tx, ty: đích trong parent; type; make(): dựng một bản sao;
     *      itemZ, fxZ, textZ: z vẽ trong parent; cb}.
     */
    function collect(o) {
        var par = o.parent, root = MHLayout.build('collecteffect'), items = [], i;
        root.setVisible(true);
        root.setPosition(o.x, o.y);
        par.addChild(root, o.textZ || 0);
        var t = MHLayout.find(root, 'addText');
        if (t) {
            t.setPosition(0, -20);
            t.setScale(1);
            if (t._txt && t._txt.setTextColor) t._txt.setTextColor(WHITE);
            MHLayout.setText(t, '+' + o.q + ' ' + (ITEM_TEXT[o.type] || ''));
        }
        MHUpgrade.FX.recover(par, o.x, o.y, o.fxZ || 0);
        for (i = 0; i < o.n; i++) {
            var k = o.make(), a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * o.r;
            k.setPosition(o.x, o.y);
            par.addChild(k, o.itemZ || 0);
            k.runAction(cc.moveTo(0.25, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d).easing(cc.easeQuadraticActionOut()));
            items.push(k);
        }
        if (t) MHLayout.punchScale(t, 0.2, 0.2, 0.7, 10, 1);
        root.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
            if (t) {
                t.runAction(cc.moveTo(1.0, 0, 100).easing(cc.easeQuarticActionIn()));
                if (t._txt) t._txt.runAction(cc.fadeTo(1.0, 77));
            }
            for (var j = 0; j < items.length; j++) {
                items[j].stopAllActions();
                items[j].runAction(cc.moveTo(0.3 + Math.random() * 0.3, o.tx, o.ty).easing(cc.easeQuarticActionIn()));
            }
        }), cc.delayTime(0.62), cc.callFunc(function () {
            for (var j = items.length - 1; j >= 0; j--) items[j].removeFromParent(true);
            items = [];
            if (o.cb) o.cb();
        }), cc.delayTime(0.38), cc.removeSelf()));
    }

    // ------------------------------------------------------------------ SurvivalGameoverPopup
    /**
     * SurvivalGameoverPopupManager.Init gốc (tầng 1, có hiệu ứng): WinContent = thắng, LoseContent = thua, nút x2 GEMS khi
     * thắng + có video + phần thưởng là gem.
     *   Thua: sfx_lose; giá hồi cả đội = fullreviveprice[khu Challenge - 1]; RevivalbeContent khi chưa hồi sinh, không thì
     *   UnreviableContent. (Gốc khu 9-12 đọc giá vượt mảng, Init ném -> hồi miễn phí không giới hạn: lỗi đã sửa, giá lấy
     *   phần tử cuối — MHRules.fullRevivePrice.)
     *   Thắng: sfx_win2; phần thưởng (UniversalItem) + "N x", "x2 GEMS (get 2N)", "LEVEL ch-lv REWARD"; AddReward; InitStars.
     * HOME -> sảnh; RETRY -> đủ 5 tim thì trừ 5 tim, chơi lại màn (thiếu: AddHeartPopup tầng 2 "Not enough hearts");
     * NEXT BATTLE -> màn kế CÙNG khu: như RETRY với màn kế; hết khu (màn kế thuộc khu sau hoặc hết bảng) -> trận Safari của
     * khu (chapter - 1), không mất tim. Khu Challenge 12 (sự kiện Xmas) gốc nạp trận Safari khu 12 không tồn tại -> clone
     * về sảnh. Phím back không làm gì.
     */
    function gameOver(L, e) {
        var b = L.b, level = e.level, row = MHData.survival[level], win = !!e.win;
        var team = members(b), price = 0, cover = null;
        var p = L.pushPopup(new MHLayout.Popup(L, 'survivalgameoverpopup', { layer: 1 }));
        var c = p.find('frame (1)/Content'), wc = MHLayout.find(c, 'WinContent'), lc = MHLayout.find(c, 'LoseContent');
        var qText = MHLayout.find(wc, 'rewardQuantityText'), item = MHLayout.find(qText, 'UniversalItem');
        var mBtn = MHLayout.find(wc, 'MultipleGemBtn');
        if (wc) wc.setVisible(win);
        if (lc) lc.setVisible(!win);
        if (mBtn) mBtn.setVisible(win && B.adReady() && row.it === 1);
        if (!win) {
            MHSound.play('sfx_lose');
            price = MHRules.fullRevivePrice(row.ch - 1);
            var rc = MHLayout.find(lc, 'RevivalbeContent'), uc = MHLayout.find(lc, 'UnreviableContent');
            MHLayout.setText(MHLayout.find(rc, 'FullReviveObject (1)/reviveBtn/revivePriceText'), String(price));
            if (rc) rc.setVisible(!b.revived);
            if (uc) uc.setVisible(b.revived);
            if (b.revived) fitLose(p, c, lc);
        } else {
            MHSound.play('sfx_win2');
            MHChallenge.universalItem(item, row.it, row.rid, false);
            MHLayout.setText(qText, row.q + ' x');
            MHLayout.setText(MHLayout.find(mBtn, 'multipleGemText'), 'x2 GEMS\n<size=75%>(get ' + row.q * 2 + '<sprite=0>)');
            MHLayout.setText(MHLayout.find(wc, 'rewardText'), '<size=60%>LEVEL ' + row.ch + '-' + row.lv + '</size>\nREWARD');
            addReward(row);
            stars();
        }

        /** CollectEffect(số thưởng, min(số, 6), 1,5 m, phần thưởng + (0, 1,2 m), (0, mép trên màn), bản sao phần thưởng). */
        function reward() {
            var at = c.convertToNodeSpace(item.convertToWorldSpace(cc.p(0, 0)));
            var top = c.convertToNodeSpace(L.stage.convertToWorldSpace(cc.p(0, L.hy)));
            // bản sao ở z phần thưởng + 1 m (sau mọi thứ của WinContent, trước khung); chữ ở z phần thưởng - 0,1 (trên cùng)
            collect({ parent: c, x: at.x, y: at.y + 120, q: row.q, n: Math.min(row.q, 6), r: 150, tx: top.x, ty: top.y,
                      type: row.it, itemZ: -1, fxZ: 1, textZ: 1100,
                      make: function () {
                          var k = MHLayout.build(item._def);
                          k.setVisible(true);
                          MHChallenge.universalItem(k, row.it, row.rid, false);
                          return k;
                      } });
        }
        /**
         * InitStars gốc: 3 sao, trừ 1 khi đội không còn đủ (numOfMyTeamMembers < số quái trong đội), trừ 1 khi đã hồi sinh;
         * ghi sao màn (chỉ khi không thấp hơn sao cũ); cả 3 sao tô đen; 1 s sau, mỗi 0,7 s một sao: trắng + punch (0,5, 0,5)
         * 0,4 s + SkillButtonRecoverEffect ở sao; hết sao: punch (0,1, 0,1) 0,4 s chữ số thưởng + CollectEffect.
         */
        function stars() {
            var n = starCount(b.sv.members, team, b.revived), wi = MHLayout.find(wc, 'winIcon'), st = [];
            var steps = [cc.delayTime(1.0)], i;
            P.setSstar(level, n, false);
            for (i = 0; i < 3; i++) {
                var s = MHLayout.find(wi, STARS[i]);
                st.push(s);
                if (s && s._vis) MHArt.tint(s._vis, BLACK);
            }
            for (i = 0; i < n; i++) (function (s) {
                steps.push(cc.callFunc(function () {
                    if (!s) return;
                    if (s._vis) MHArt.tint(s._vis, WHITE);
                    MHLayout.punchScale(s, 0.5, 0.5, 0.4, 10, 1);
                    MHUpgrade.FX.recover(wi, s.getPositionX(), s.getPositionY(), s.getLocalZOrder() + 1);
                }), cc.delayTime(0.7));
            })(st[i]);
            steps.push(cc.callFunc(function () {
                MHLayout.punchScale(qText, 0.1, 0.1, 0.4, 10, 1);
                reward();
            }));
            p.node.runAction(cc.sequence(steps));
        }
        /** HaveEnoughHeart gốc: đủ 5 tim; thiếu thì AddHeartPopup "Not enough hearts" tầng + 1. */
        function enough() {
            if (P.hearts() >= P.HEART_COST) return true;
            MHChallenge.addHeart(L, true, 2);
            return false;
        }
        /** Revive gốc: thanh gem sang chế độ "+N" rồi hồi sinh. */
        function revive(n) {
            L.setGemMode(1);
            return b.revive(n);
        }
        /**
         * Nút video (Half revive / x2 GEMS): không có video -> thoại tầng 2 "Wait a second to load ads."; có -> BlackCover
         * ngay dưới tầng 2, xem. Xem hết hay bỏ ngang: gỡ lớp phủ (nút vẫn còn, bấm lại được); xem hết thì onDone.
         */
        function watch(onDone, sfx) {
            if (!B.adReady()) { B.dialog(L, { text: ADS_WAIT, ok: 'OK', layer: 2 }); return; }
            if (sfx) MHSound.play('sfx_click_positive');
            cover = B.blackCover(L, MHLayout.layerZ(L, 2) - 1);
            B.rewarded(function (got, shown) {
                if (!shown || p.closed) return;
                if (cover) { cover.close(); cover = null; }
                if (got) onDone();
            }, true);
        }
        /** OnWatchAdsToHalfReviveSuccessfully: sfx_click_positive, Revive((số quái trong đội + 1) / 2), đóng popup. */
        function halfDone() {
            MHSound.play('sfx_click_positive');
            if (!revive((team + 1) >> 1)) return false;
            p.close();
        }
        p.bind({
            OnHomeBtnClicked: function () { L.exitToLobby(true); },
            OnRetryBtnClicked: function () {
                if (!enough()) return;
                P.addHearts(-P.HEART_COST);
                L.leave(function () { L.scene.startSurvival(level, { cover: true }); }, true);
            },
            OnNextBattleClicked: function () {
                var nb = nextBattle(level);
                if (nb.level !== undefined) {
                    if (!enough()) return;
                    P.addHearts(-P.HEART_COST);
                    L.leave(function () { L.scene.startSurvival(nb.level, { cover: true }); }, true);
                    return;
                }
                L.leave(function () {
                    if (nb.zone < MHData.cities.length) L.scene.startBattle(nb.zone, { cover: true, keepZone: true });
                    else L.scene.showLobby();
                }, true);
            },
            OnHalfReviveBtnClicked: function () {
                watch(function () {
                    B.dialog(L, { text: "You've watched a video and revived.", ok: 'OK', layer: 2, first: true,
                                  onOk: halfDone, onCancel: halfDone });
                }, true);
            },
            OnFullReviveBtnClicked: function () {
                var have = P.gems();
                if (have < price) {
                    MHSound.play('sfx_not_enough_gem');
                    B.missingGems(L, price - have, 2);
                    return;
                }
                MHSound.play('sfx_click_positive');
                P.spendGems(price);
                L.refreshTop();          // sự kiện 6: thanh gem (chế độ 0) hiện số gem sau khi trừ
                revive(team);
                p.close();
            },
            OnAdsMultiplyGemClicked: function () {
                watch(function () {
                    if (mBtn) mBtn.setVisible(false);
                    // AddGemIncrement(chữ số thưởng, N, max(N, 7), 1 m): gem sinh trước popup rồi lọt ngay sau khung (z
                    // thanh gem trận -6,1 xa hơn popup tầng 1 -12), cộng hồ sơ (AddSmallNumOfGem), sfx_buy_gem
                    L.gem.add(qText, row.q, Math.max(row.q, 7), 1.0, { z: p.z + 1, dropAt: 0.04, dropZ: 25 });
                    P.addGems(row.q);
                    MHSound.play('sfx_buy_gem');
                    MHLayout.setText(qText, row.q * 2 + ' x');
                    reward();
                });
            }
        });
        p.onBack = function () {};
        // wow 05/11 (MH_FX): thua thì huy hiệu LOSE bung, hàng hồi sinh / gợi ý + nút bung so le, RETRY thở (thắng đã có sao +
        // phần thưởng bay theo gốc)
        if (!win && lc) {
            var W = MHLayout, F = MH_FX, rcw = MHLayout.find(lc, 'RevivalbeContent');
            W.popIn(MHLayout.find(lc, 'loseIcon'), F.body0 - 0.04, { from: 0.4 });
            W.stagger([MHLayout.find(rcw, 'HalfReviveObject (1)'), MHLayout.find(rcw, 'FullReviveObject (1)')], F.body0, F.step);
            W.popBreathe(MHLayout.find(lc, 'retryBtn'), F.body0 + F.step * 2);
        }
        return p;
    }
    /**
     * ĐỢT 16 (máy v54: DEFEATED lần 2 — đã hồi sinh, 2 hàng Half / Full revive ẩn, chỉ còn TIPS + RETRY / HOME -> nửa trên khung
     * trống to): khung co LOSE_CUT mỗi đầu (giữ tâm; đinh trên / dưới theo mép), mèo + ruy băng DEFEATED xuống, hàng RETRY / HOME
     * lên (lề đáy giữ nguyên 146), TIPS giữa đáy ruy băng và đỉnh hàng nút (khe ~100 mỗi bên).
     */
    var LOSE_CUT = 175, LOSE_TIPS_Y = 40;
    function fitLose(p, c, lc) {
        var fr = p.find('frame (1)'), d = LOSE_CUT, F = MHLayout.find;
        if (!fr || !fr._def || !fr._def.dim || fr._cut) return;
        fr._cut = true;
        MHLayout.sliceSize(fr, fr._def.dim[0], fr._def.dim[1] - 2 * d);
        var st = F(fr, 'mcStudT'), sb = F(fr, 'mcStudB'), icon = F(lc, 'loseIcon'), tips = F(lc, 'UnreviableContent/tipsText (1)');
        if (st) st.setPositionY(st.getPositionY() - d);
        if (sb) sb.setPositionY(sb.getPositionY() + d);
        if (icon) icon.setPositionY(icon.getPositionY() - d);
        [F(lc, 'retryBtn'), F(c, 'homeBtn')].forEach(function (n) { if (n) n.setPositionY(n.getPositionY() + d); });
        if (tips) tips.setPositionY(LOSE_TIPS_Y);
    }
    /** AddReward gốc: 0 kẹo quái (AddCandies), 1 gem (AddSmallNumOfGem: không bắn sự kiện 6), 2 tim (AddHeart). */
    function addReward(row) {
        if (row.it === 0) P.addCandy(row.rid, row.q);
        else if (row.it === 1) P.addGems(row.q);
        else if (row.it === 2) P.addHearts(row.q);
    }

    return { pause: pause, gameOver: gameOver, collect: collect, addReward: addReward, starCount: starCount,
             nextBattle: nextBattle };
})();
