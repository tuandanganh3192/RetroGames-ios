// FILE: src/jsGames/MonsterHunter/MHPickKeep.js
/**
 * MHPickKeep — popup "PICK AND KEEP" cuối lượt (GameoverRewardPopupManager gốc), dựng từ prefab gameoverrewardpopup.
 * Chỉ mở khi có ít nhất 1 lượt (điểm >= 20); dưới đó finishRun về thẳng sảnh như gốc.
 *
 * Thông số prefab: onStartDelay 0,5 s, sneakPeekOpenDelay 3 s, swapDuration 0,2 s, numOfSwap 10, endPickingDelay 1,2 s,
 * btnFlyinDuration 0,6 s; RewardBallManager: openDuration 0,3 s, openMovingDis 1 m. Mọi tween OutQuad.
 *  1. 9 bóng 3 hàng (cách ngang 2,9 m, dọc 2,5 m từ mẫu RewardBall). 0,5 s sau mở hé cả 9 (TurnOnSneakPeek_Open:
 *     hai nửa tách ±1 m, khói, 0,15 s sau quà phình 0,1 -> 1, 0,3 s thì ẩn vỏ), xem 3,3 s (chạm để bỏ qua).
 *  2. Đóng lại (vỏ khép, quà co 0,1 rồi ẩn), chờ 0,6 s, tráo numOfSwap-2 = 8 cặp TRONG SỐ BÓNG CHƯA CHỌN (mỗi cặp bay
 *     0,18 s, cách 0,2 s), rồi gom cả về ô giữa 0,2 s và toả về chỗ 0,2 s.
 *  3. Chạm mở: lượt k nhận phần tử k của MHReward.build BẤT KỂ bóng nào (đúng gốc). Chữ thoại chỉ đặt lúc mở
 *     ("PICK AND KEEP {tổng lượt}") và khi mua thêm ("PICK 1 MORE"), không đếm lùi. Hộp thoại có sẵn numOfPick bóng
 *     nhỏ úp (MiniMonsterInfo); 0,6 s sau mỗi lần chạm bóng nhỏ kế tiếp lật thành icon quái + nhãn new/lv up/evol.
 *  4. Hết lượt, 1,2 s sau: cụm nút bay lên từ dưới một chiều cao màn, khung thoại cậu bé trượt ra trái một bề ngang
 *     màn (0,6 s); bóng chưa chọn lật ra phần còn lại (thứ tự ngẫu nhiên) tô lockedColor, bóng đã chọn gắn "picked".
 *     +1 Reward (tới maxpick lượt): xem ad (1 lần mỗi popup) hoặc trả gem (giá đỏ khi thiếu). Mua xong thì ngược
 *     lại: nút bay xuống, khung thoại về, bóng chưa chọn khép, 0,3 s sau tráo lại như bước 2.
 * Phần thưởng là kẹo: MHProfile.addCandy ngay lúc mở (đóng app giữa chừng cũng không mất).
 */
var MHPickKeep = (function () {
    var COLS = 3, DX = 290, DY = 250, START = 0.5, PEEK = 3.0, SWAPS = 10 - 2, SWAP_T = 0.2, END_DELAY = 1.2, FLY_T = 0.6,
        OPEN_T = 0.3, OPEN_DY = 100, FLY_DELAY = 0.3, TAG_OPEN = 11, TAG_SHAKE = 9, TAG_PEEK = 12;

    function q(a) { return a.easing(cc.easeQuadraticActionOut()); }

    function open(L, res) {
        var p = L.pushPopup(new MHLayout.Popup(L, 'gameoverrewardpopup'));
        // Init gốc: SetAverageGem(gemEarnedIngame + gemBonusIngame) — chỉ lượt có Pick and keep mới vào trung bình gem free
        MHProfile.noteRunGems(res.gems + res.bonus);
        var root = p.node, sample = p.find('RewardBall');
        var list = MHReward.build(res.caught, res.score, Math.random);
        var picks = MHRules.pickCount(res.score), used = 0, bought = 0, state = 'start', opened = 0, adUsed = false;
        var maxPick = MHRules.maxPick || 6;
        var balls = [], slots = [], i;
        var x0 = sample.getPositionX(), y0 = sample.getPositionY();
        sample.setVisible(false);
        var dlg = p.find('dialogBg (2)'), btns = p.find('OfficialAllBtns'), touch = p.find('OpeningTouchObject');
        var dlgX = dlg ? dlg.getPositionX() : 0, btnY = btns ? btns.getPositionY() : 0, H = L.hy * 2;
        // hàng bóng nhỏ trong hộp thoại cậu bé (MiniMonsterInfo.Init cả 6: bóng úp, ẩn icon quái + 3 nhãn; nhớ chỗ
        // 3 nhãn để OpenMonster xếp nhãn đang bật từ trên xuống)
        var minis = [], NOTI = ['new', 'lv up', 'evol'];
        for (i = 0; i < 6; i++) {
            var mm = MHLayout.find(dlg, 'Balls/' + (i ? 'miniMonsterData (' + i + ')' : 'miniMonsterData'));
            if (!mm) continue;
            var mi = { node: mm, ball: MHLayout.find(mm, 'ball'), icon: MHLayout.find(mm, 'monsterIcon'), noti: [], at: [] };
            if (mi.ball) mi.ball.setVisible(true);
            if (mi.icon) mi.icon.setVisible(false);
            for (var t = 0; t < NOTI.length; t++) {
                var nt = MHLayout.find(mm, NOTI[t]);
                mi.noti.push(nt);
                mi.at.push(nt ? nt.getPosition() : null);
                if (nt) nt.setVisible(false);
            }
            minis.push(mi);
        }
        /**
         * SetupMiniMonsterInfoPos: bật numOfPick bóng đầu, ẩn phần còn lại, căn giữa quanh Balls (centerMiniMonInfo),
         * cách nhau Lerp(maxMiniInfoDis 1,5 m, minMiniInfoDis 0,9 m, (numOfPick - 1) / maxpick).
         */
        function layoutMinis() {
            var n = Math.min(picks, minis.length), sp = 150 + (90 - 150) * Math.min(1, (n - 1) / maxPick);
            for (var k = 0; k < minis.length; k++) {
                minis[k].node.setVisible(k < n);
                if (k < n) minis[k].node.setPosition(-sp * (n - 1) / 2 + k * sp, 0);
            }
        }
        layoutMinis();
        if (dlg) dlg.setVisible(true);
        // vùng chạm-để-bỏ-qua phủ cả 9 bóng: chỉ bật lúc đang xem thử (gốc SetActive true/false), không thì nuốt chạm bóng
        if (touch) touch.setVisible(false);
        // Init gốc: cụm nút bật sẵn nhưng đứng ngoài màn, dưới một chiều cao màn
        if (btns) { btns.setVisible(true); btns.setPositionY(btnY - H); }
        p.text('dialogBg (2)/contentText', 'PICK AND KEEP ' + picks);

        for (i = 0; i < 9; i++) {
            var b = MHLayout.build(sample._def), pos = cc.p(x0 + (i % COLS) * DX, y0 - Math.floor(i / COLS) * DY);
            b.setVisible(true);
            b.setPosition(pos);
            slots.push(pos);
            root.addChild(b, sample.getLocalZOrder());
            var up = MHLayout.find(b, 'upperHalfWrapper'), lo = MHLayout.find(b, 'lowerHalfWrapper');
            up.setVisible(true); lo.setVisible(true);
            var mr = MHLayout.find(b, 'MonsterReward');
            mr.setVisible(false);
            var ball = { node: b, up: up, lo: lo, mr: mr, picked: false };
            balls.push(ball);
            fill(ball, list[i]);
            (function (ball) {
                p.on(b, function () { tap(ball); }, { rect: [0, 0, 200, 200] });
            })(ball);
        }

        function fill(ball, r) {
            if (!r) return;
            var sw = MHLayout.find(ball.mr, 'scaleWrapper');
            MHBattlePopups.setSprite(MHLayout.find(sw, 'monster'), 'PokemonCollection/' + r.id);
            var tb = MHLayout.find(sw, 'TierBg');
            if (tb && tb._vis) MHArt.tint(tb._vis, MHData.colors[MHBattlePopups.TIER_COL[r.tier]] || '#325687ff');
            MHLayout.setText(MHLayout.find(tb, 'TextMeshPro'), MHRules.TIER_NAME[r.tier]);
            MHLayout.setText(MHLayout.find(sw, 'multiplier'), 'x' + r.qty);
        }
        /** isRewardUnderBlackCover: quà lật ra lúc kết thúc tô lockedColor (xám). */
        function dim(ball, on) {
            var m = MHLayout.find(ball.mr, 'scaleWrapper/monster');
            if (m && m._vis) MHArt.tint(m._vis, on ? MHData.colors.lockedColor : '#ffffffff');
        }
        /** RewardBallManager.TurnOnSneakPeek_Open. */
        function peekOpen(ball, dark) {
            var n = ball.node;
            n.stopActionByTag(TAG_OPEN);
            ball.up.stopAllActions(); ball.lo.stopAllActions(); ball.mr.stopAllActions();
            ball.up.setVisible(true); ball.lo.setVisible(true);
            ball.up.runAction(q(cc.moveTo(OPEN_T, 0, OPEN_DY)));
            ball.lo.runAction(q(cc.moveTo(OPEN_T, 0, -OPEN_DY)));
            MHFx.burst(n, 'CFXM3_T_SmokePuff', 0, 0, { d: 300, t: 0.5, s0: 0.5, s1: 1.5, z: 5 });
            var a = cc.sequence(cc.delayTime(OPEN_T / 2), cc.callFunc(function () {
                ball.mr.setVisible(true);
                ball.mr.setScale(0.1);
                dim(ball, dark);
                ball.mr.runAction(q(cc.scaleTo(OPEN_T / 2, 1)));
            }), cc.delayTime(OPEN_T / 2), cc.callFunc(function () { ball.up.setVisible(false); ball.lo.setVisible(false); }));
            a.setTag(TAG_OPEN);
            n.runAction(a);
        }
        /** TurnOffSneakPeek_Open: vỏ hiện lại và khép, quà co về 0,1 rồi ẩn (bỏ tô xám). */
        function peekClose(ball) {
            ball.node.stopActionByTag(TAG_OPEN);
            ball.up.stopAllActions(); ball.lo.stopAllActions(); ball.mr.stopAllActions();
            ball.up.setVisible(true); ball.lo.setVisible(true);
            ball.up.runAction(q(cc.moveTo(OPEN_T, 0, 0)));
            ball.lo.runAction(q(cc.moveTo(OPEN_T, 0, 0)));
            dim(ball, false);
            if (ball.mr.isVisible()) {
                ball.mr.runAction(cc.sequence(q(cc.scaleTo(OPEN_T, 0.1)), cc.callFunc(function () {
                    ball.mr.setVisible(false);
                    ball.mr.setScale(1);
                })));
            }
        }
        /** Lắc 4 độ (0,2 s) mỗi ~1,5 s các bóng chưa chọn. */
        function shake(on) {
            for (var k = 0; k < balls.length; k++) {
                var n = balls[k].node;
                n.stopActionByTag(TAG_SHAKE);
                n.setRotation(0);
                if (!on || balls[k].picked) continue;
                var a = cc.repeatForever(cc.sequence(cc.delayTime(1.5 + Math.random() * 0.6), q(cc.rotateTo(0.05, 4)),
                                                     q(cc.rotateTo(0.1, -4)), q(cc.rotateTo(0.05, 0))));
                a.setTag(TAG_SHAKE);
                n.runAction(a);
            }
        }
        /** AddSwapToSequence: chờ lead, tráo 8 cặp trong số bóng chưa chọn, gom về ô giữa rồi toả ra; xong gọi done. */
        function swapSeq(lead, done) {
            var free = [], k;
            for (k = 0; k < balls.length; k++) if (!balls[k].picked) free.push(balls[k]);
            var seq = [cc.delayTime(lead)];
            if (free.length > 1) {
                for (var s = 0; s < SWAPS; s++) {
                    seq.push(cc.callFunc(function () {
                        var a = Math.floor(Math.random() * free.length), c = Math.floor(Math.random() * free.length);
                        if (c === a) c = (c + 1) % free.length;
                        var na = free[a].node, nc = free[c].node, pa = na.getPosition(), pc = nc.getPosition();
                        na.runAction(q(cc.moveTo(SWAP_T * 0.9, pc)));
                        nc.runAction(q(cc.moveTo(SWAP_T * 0.9, pa)));
                    }));
                    seq.push(cc.delayTime(SWAP_T));
                }
                seq.push(cc.callFunc(function () {
                    for (var j = 0; j < free.length; j++) {
                        var n = free[j].node, at = n.getPosition();
                        n.runAction(cc.sequence(q(cc.moveTo(SWAP_T, slots[4])), q(cc.moveTo(SWAP_T, at))));
                    }
                }));
                seq.push(cc.delayTime(SWAP_T * 2));
            }
            seq.push(cc.callFunc(done));
            root.runAction(cc.sequence(seq));
        }

        // 1) mở hé cho xem thử
        root.runAction(cc.sequence(cc.delayTime(START), cc.callFunc(function () {
            state = 'peek';
            if (touch) touch.setVisible(true);
            MHSound.play('sfx_openPkb');
            for (var k = 0; k < balls.length; k++) peekOpen(balls[k], false);
            var t = cc.sequence(cc.delayTime(OPEN_T + PEEK), cc.callFunc(endPeek));
            t.setTag(TAG_PEEK);
            root.runAction(t);
        })));
        if (touch) p.on(touch, function () { if (state === 'peek') endPeek(); }, { press: false });

        // 2) đóng lại + tráo
        function endPeek() {
            if (state !== 'peek') return;
            state = 'swap';
            if (touch) touch.setVisible(false);
            root.stopActionByTag(TAG_PEEK);
            for (var k = 0; k < balls.length; k++) peekClose(balls[k]);
            swapSeq(OPEN_T + 0.3, function () {
                state = 'pick';
                shake(true);
            });
        }

        // 3) chọn
        function tap(ball) {
            if (state !== 'pick' || ball.picked || used >= picks) return;
            var r = list[used];
            used++;
            ball.picked = true;
            ball.node.stopActionByTag(TAG_SHAKE);
            ball.node.setRotation(0);
            fill(ball, r);
            MHSound.play('sfx_openPkb');
            peekOpen(ball, false);
            MHProfile.addCandy(r.id, r.qty);
            // OpenReward: nửa mở + nửa mở + flyingDelayDur 0,3 s rồi UpdateDatabase -> OpenMiniMonsterInfo
            root.runAction(cc.sequence(cc.delayTime(OPEN_T + FLY_DELAY), cc.callFunc(function () { openMini(r.id); })));
            if (used >= picks) {
                state = 'wait';
                shake(false);
                root.runAction(cc.sequence(cc.delayTime(END_DELAY), cc.callFunc(endPicking)));
            }
        }
        /**
         * MiniMonsterInfo.OpenMonster (kẹo đã cộng): bóng úp thành icon quái + hiệu ứng hồi nút; nhãn "new" khi quái
         * chưa xem ở bộ sưu tập (trạng thái < Caught), "lv up" khi chưa max cấp và đủ kẹo, "evol" khi có tiến hoá và
         * đủ cấp. Nhãn bật xếp từ chỗ nhãn đầu xuống.
         */
        function openMini(id) {
            var mi = minis[opened++];
            if (!mi) return;
            if (mi.ball) mi.ball.setVisible(false);
            if (mi.icon) {
                mi.icon.setVisible(true);
                MHBattlePopups.setSprite(mi.icon, 'PokemonCollection/' + id);
                MHLayout.restamp(MHFx.burst(mi.icon, 'CFXM3_T_GlowStar', 0, 0, { add: true, d: 260, t: 0.45, s0: 0.5, s1: 1.5 }), -1);
            }
            var mon = MHData.monsters[id], lv = MHProfile.level(id), cost = MHProfile.levelUpCost(id);
            var on = [MHProfile.state(id) < 3, !cost.max && MHProfile.candy(id) >= cost.candy, mon.evoid > 0 && lv >= mon.evolv];
            for (var t = 0, s = 0; t < on.length; t++) {
                if (!mi.noti[t]) continue;
                mi.noti[t].setVisible(on[t]);
                if (on[t]) mi.noti[t].setPosition(mi.at[s++]);
            }
        }

        // 4) hết lượt (StartEndPickingSequence): nút vào, khung thoại ra, lật phần còn lại
        function endPicking() {
            state = 'done';
            refreshMore();
            if (btns) { btns.stopAllActions(); btns.runAction(q(cc.moveTo(FLY_T, btns.getPositionX(), btnY))); }
            if (dlg) { dlg.stopAllActions(); dlg.runAction(q(cc.moveTo(FLY_T, dlgX - 1080, dlg.getPositionY()))); }
            var rest = list.slice(used), k, j, t;
            for (k = rest.length - 1; k > 0; k--) { j = Math.floor(Math.random() * (k + 1)); t = rest[k]; rest[k] = rest[j]; rest[j] = t; }
            for (k = 0, j = 0; k < balls.length; k++) {
                var b = balls[k];
                if (b.picked) {
                    var pl = MHLayout.find(b.node, 'pickedLabel');
                    if (pl) pl.setVisible(true);
                    continue;
                }
                fill(b, rest[j++]);
                peekOpen(b, true);
            }
        }
        var omp = MHLayout.find(btns, 'OneMorePickBtns');
        function canMore() { return picks < maxPick && used < balls.length; }
        function refreshMore() {
            var ok = canMore();
            if (omp) omp.setVisible(ok);
            if (!ok) return;
            var price = MHRules.morePickPrice(bought), ct = MHLayout.find(omp, 'payGemBtn/costText');
            MHLayout.setText(ct, String(price));
            if (ct && ct._txt && ct._txt.setTextColor) {
                ct._txt.setTextColor(MHProfile.gems() < price ? MHData.colors.outOfGemTextColor : '#ffffffff');
            }
            var wa = MHLayout.find(omp, 'watchAdsBtn');
            if (wa) wa.setVisible(!adUsed && MHBattlePopups.adReady());
        }
        // StartOneMorePickSequence
        function onePick() {
            picks++;
            bought++;
            state = 'swap';
            layoutMinis();
            p.text('dialogBg (2)/contentText', 'PICK 1 MORE');
            if (btns) { btns.stopAllActions(); btns.runAction(q(cc.moveTo(FLY_T, btns.getPositionX(), btnY - H))); }
            if (dlg) { dlg.stopAllActions(); dlg.runAction(q(cc.moveTo(FLY_T, dlgX, dlg.getPositionY()))); }
            for (var k = 0; k < balls.length; k++) if (!balls[k].picked) peekClose(balls[k]);
            swapSeq(0.3, function () {
                state = 'pick';
                shake(true);
            });
        }
        var busy = false;
        p.bind({
            OnFinishBtnClicked: function () {
                if (state !== 'done') return;
                MHSound.play('sfx_click_positive');
                p.close();
                L.exitToLobby(true);
            },
            OnOneMorePick_PayGemClicked: function () {
                if (state !== 'done' || !canMore()) return;
                var price = MHRules.morePickPrice(bought);
                if (!MHProfile.spendGems(price)) {
                    MHSound.play('sfx_not_enough_gem');
                    MHBattlePopups.missingGems(L, price - MHProfile.gems(), 1);
                    return;
                }
                MHSound.play('sfx_click_positive');
                onePick();
            },
            // sfx_click_positive, BlackCover ngay dưới tầng 1, xem video. Xong hay bỏ ngang (FinishWatchAds): ẩn nút video,
            // gỡ lớp phủ; xem hết thì watchedAdsSuccessfully + StartOneMorePickSequence. Không mở được: lớp phủ tự hết giờ.
            OnOneMorePick_WatchAdClicked: function () {
                if (state !== 'done' || !canMore() || busy || adUsed) return;
                busy = true;
                MHSound.play('sfx_click_positive');
                var cover = MHBattlePopups.blackCover(L, MHLayout.layerZ(L, 1) - 1);
                MHBattlePopups.rewarded(function (ok, shown) {
                    busy = false;
                    if (!shown) return;
                    cover.close();
                    var wa = MHLayout.find(omp, 'watchAdsBtn');
                    if (wa) wa.setVisible(false);
                    if (!ok) return;
                    adUsed = true;
                    onePick();
                }, true);
            }
        });
        p.onBack = function () {
            if (state === 'peek') endPeek();
        };
        return p;
    }

    return { open: open };
})();
