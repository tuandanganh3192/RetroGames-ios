// FILE: src/jsGames/MonsterHunter/MHBattlePopups.js
/**
 * MHBattlePopups — popup trong trận của Monster Catch, dựng từ prefab gốc:
 *   pause(L, page)    PausePopup: trang PAUSE (BEST/SCORE, RESUME, END GAME, nhạc) + trang thống kê (thanh mốc
 *                     thưởng, quái đã bắt 6 con/trang)
 *   dialog(host, o)   DialogFragmentPopup: cậu bé + lời nhắn + 1 hoặc 2 nút (QUIT xác nhận, thiếu gem...)
 *   items(L, emerg)   UseItemPopup: ITEMS / EMERGENCY, 3 item USE/BUY
 *   gameOver(L, e)    GameoverRevivePopup: hồi sinh nửa đội (ad) / cả đội (gem), xN gem (ad), END GAME
 *   blackCover(h, z)  UIPrefab/BlackCover: lớp phủ chờ video (vòng reload xoay, quá 5/15 s báo Service unavailable)
 * Mọi popup đẩy tầng chạm riêng (chặn chạm phía dưới), lớp trận đứng hình khi có popup.
 * Wow 05/11 (MH_FX): khối popup bung (MHLayout.Popup), rồi nội dung chính hiện so le, số đếm lên, nút chính thở; thoại
 * hỏi thoát (o.leave) có quầng tia xoay sau chân dung + lấp lánh quanh khung. Không popup nào dừng director.
 * Ad thưởng: MHBattlePopups.rewarded(cb(ok, shown)) — MyGameAds.showRewardedForReward rồi về qua CasualAds.afterAd.
 */
var MHBattlePopups = (function () {
    var TH = MHData.constants.rewardthreshold;
    var TIER_COL = ['tierDColor', 'tierCColor', 'tierBColor', 'tierAColor', 'tierAColor', 'tierSColor', 'tierSColor'];
    var OVER_CUT = 180;     // đợt 16: GAME OVER không còn hàng hồi sinh / xN GEMS -> khung cắt đáy 180 (gameOver.compact)
    /** GetTierBackgroundColor gốc (vòng kẹo nền, PkmIconManager.TurnOnPokemonIcon): tier?BgColor, có alpha. */
    function tierBg(t) { return MHData.colors[TIER_COL[t].replace(/Color$/, 'BgColor')] || '#47494984'; }

    function loc(k, a, b) {
        var s = MHData.loc[k] || k;
        if (a !== undefined) s = s.replace('{0}', a);
        if (b !== undefined) s = s.replace('{1}', b);
        return s;
    }
    function toast(s) {
        if (typeof NativeUtils !== 'undefined' && NativeUtils.showToast) NativeUtils.showToast(s);
        else cc.log('MH toast: ' + s);
    }
    /** AdsManager.IsAdsAvailable gốc: còn lượt video trong ngày (ADLEFT, sang ngày nạp lại adslimit) VÀ có sẵn video. */
    function adReady() {
        if (MHProfile.adsLeft() <= 0) return false;
        try { return typeof MyGameAds !== 'undefined' && MyGameAds.getInstance().isRewardedForRewardReady(); }
        catch (e) { return false; }
    }
    /**
     * Xem ad thưởng; cb(true, true) khi có thưởng, cb(false, true) khi bỏ ngang, cb(false, false) khi không có ad
     * (không mở được). Luôn gọi cb đúng một lần. quiet = không toast khi không mở được (luồng có BlackCover: gốc
     * Heyzap 'failed' không ai nghe, lớp phủ tự hết giờ rồi báo "Service unavailable").
     * AdsManager.ShowAds gốc trừ một lượt ADLEFT mỗi lần gọi, mở được video hay không.
     */
    function rewarded(cb, quiet) {
        MHProfile.useAd();
        if (typeof MyGameAds === 'undefined') { cb(false, false); return; }
        var got = false, done = false;
        var settle = function () {
            if (done) return;
            done = true;
            var fn = function () { cb(got, true); };
            if (typeof CasualAds !== 'undefined') CasualAds.afterAd(fn); else fn();
        };
        var shown = false;
        try { shown = MyGameAds.getInstance().showRewardedForReward(function () { got = true; }, settle); } catch (e) {}
        if (!shown) {
            done = true;
            if (!quiet) toast('No video available, please try again later');
            cb(false, false);
        }
    }
    /**
     * UIPrefab/BlackCover (BlackCoverManger) gốc: nền đen 75% phủ màn + vòng reload xoay (CFX_AutoRotate), chặn chạm trong
     * lúc chờ video. countdown 5 s từ lúc bật, trừ theo khung (video che app thì đứng): chạm khi countdown <= 0, hoặc
     * countdown < -10 (15 s) -> gỡ + thoại tầng 3 "Service unavailable..." (một nút OK). Người gọi gỡ bằng close() khi
     * video xong (FinishWatchAds / Recycle); hold() = video đã trả kết quả nhưng lớp phủ còn để lại (gem free: dưới thoại
     * SUCCESS) — ngừng đếm giờ. z = popupUILayerZ[tầng + 1] + 0,1 gốc: trên popup tầng đang mở, dưới tầng kế.
     */
    function blackCover(host, z) {
        var p = new MHLayout.Popup(host, 'blackcover', { z: z, effect: false });
        if (host.pushPopup) host.pushPopup(p);
        var spin = p.find('Sprite'), t = 5, gone = false, held = false;
        if (spin) spin.runAction(cc.repeatForever(cc.rotateBy(1, 300)));
        function close(fail) {
            if (gone) return;
            gone = true;
            p.close(true);
            if (fail) dialog(host, { text: 'Service unavailable.\nPlease check your internet connection..', ok: 'OK', layer: 3 });
        }
        p.node.schedule(function (dt) {
            if (held) return;
            t -= dt;
            if (t < -10) close(true);
        }, 0);
        p.bind({ OnCoverClicked: function () { if (!held && t <= 0) close(true); } });
        p.onBack = function () {};
        return { close: function () { close(false); }, hold: function () { held = true; }, popup: p };
    }
    function ordinal(k) { return k === 1 ? '1st' : k === 2 ? '2nd' : k === 3 ? '3rd' : k + 'th'; }

    /** Đổi sprite của node bố cục (giữ ss gốc). */
    function setSprite(node, name, ss) {
        if (!node) return;
        if (node._vis) node._vis.removeFromParent(true);
        var d = node._def || {};
        var s = MHArt.sprite(name, ss || d.ss);
        node.addChild(s, 0);
        node._vis = s;
        MHLayout.restamp(s);
    }

    /**
     * reskin: tấm popup một lớp mc_panel (tools/mh_reskin.py PANEL) đổi cỡ lúc chạy — dựng lại 9-slice cỡ [w, h], dời 4 đinh
     * giữa cạnh theo, khung về y.
     */
    function panelSize(fr, w, h, y) {
        var d = fr && fr._def;
        if (!d || !d.sl) return;
        if (fr._vis) fr._vis.removeFromParent(true);
        var v = MHArt.sliced(d.sl, [w, h], d.bd, d.an);
        fr.addChild(v, 0);
        fr._vis = v;
        MHLayout.restamp(v);
        if (y !== undefined) fr.setPositionY(y);
        var hw = w / 2 - 14, hh = h / 2 - 14;
        [['mcStudT', 0, hh], ['mcStudB', 0, -hh], ['mcStudL', -hw, 0], ['mcStudR', hw, 0]].forEach(function (s) {
            var n = MHLayout.find(fr, s[0]);
            if (n) n.setPosition(s[1], s[2]);
        });
    }
    /** reskin: quái vừa khung [rộng, cao] (def 'fit' của node quái) — ảnh quái mỗi con một cỡ, thẻ cỡ cố định. */
    function fitMon(node, id) {
        var f = node && node._def && node._def.fit, s = node && node._vis;
        if (!f || !s) return;
        var z = MHArt.size('PokemonCollection/' + id), a = MHArt.axes('PokemonCollection/' + id);
        if (!z.w || !a) return;
        var k = Math.min(f[0] / z.w, f[1] / z.h);
        s.setScale(a[0] * k, a[1] * k);
    }

    /** RewardProgressManager: 4 mốc Pick and keep cách đều trên thanh, đoạn giữa hai mốc nội suy tuyến tính. */
    function progress(root, score) {
        if (!root) return;
        var names = ['reward', 'reward (1)', 'reward (2)', 'reward (3)'];
        var xs = [], x0 = null, i;
        var wrap = MHLayout.find(root, 'progressGreenWrapper');
        if (wrap) x0 = wrap.getPositionX();
        for (i = 0; i < 4; i++) {
            var r = MHLayout.find(root, names[i]);
            xs.push(r ? r.getPositionX() : 0);
            if (r && r._vis) {
                var ok = score >= TH[i];
                r._vis.setColor(ok ? cc.color(255, 255, 255) : cc.color(144, 144, 144));
            }
        }
        if (x0 === null) return;
        var px = x0, prevT = 0, prevX = x0;
        for (i = 0; i < 4; i++) {
            if (score >= TH[i]) { px = xs[i]; prevT = TH[i]; prevX = xs[i]; continue; }
            px = prevX + (xs[i] - prevX) * (score - prevT) / Math.max(1, TH[i] - prevT);
            break;
        }
        var full = -x0 * 2, fill = wrap ? MHLayout.find(wrap, 'progressGreen') : null;
        if (fill && fill._def && fill._def.sl) {
            // reskin (mockup m3_caught): thanh xanh 9-slice dài theo điểm, đầu tròn giữ nguyên (không bóp scaleX)
            wrap.setScaleX(1);
            var fd = fill._def, fw = fd.dim[0] * Math.max(0, Math.min(1, (px - x0) / full)), fh = fd.dim[1];
            if (fill._vis) fill._vis.removeFromParent(true);
            fill._vis = null;
            if (fw >= fh * 0.6) {
                var fv = MHArt.sliced(fd.sl, [Math.max(fw, fh), fh], fd.bd, fd.an);
                fill.addChild(fv, 0);
                fill._vis = fv;
                MHLayout.restamp(fv);
            }
        } else if (wrap) wrap.setScaleX(Math.max(0.001, (px - x0) / full));
        var cup = MHLayout.find(root, 'cupIcon_currentScore');
        if (cup) {
            // reskin: thẻ "SCORE n" dưới ray, kẹp trong lòng khung
            var tag = cup._def && cup._def.roff;
            cup.setPositionX(tag ? Math.max(-330, Math.min(330, px)) : px);
            MHLayout.setText(MHLayout.find(cup, 'dialogFrame (1)/curScoreText'), (tag ? 'SCORE ' : '') + score);
        }
    }

    // ------------------------------------------------------------------ PAUSE
    function pause(L, page) {
        var b = L.b, p = L.pushPopup(new MHLayout.Popup(L, 'pausepopup'));
        var pc = p.find('frame/pauseContent'), sc = p.find('frame/statisticContent');
        var best = MHProfile.best(L.zone);   // gốc GetBestScore: điểm cao đã lưu, không lấy max với điểm đang chơi
        // reskin (mockup m3_pause): một dải "ZONE n | BEST n | SCORE n", nút loa tròn góc phải trên, viên "CAUGHT xN"
        var rs = !!MHLayout.find(pc, 'mcStrip');
        MHLayout.setText(MHLayout.find(pc, 'best/bestScoreZone'), (rs ? 'ZONE ' : 'Zone ') + (L.zone + 1));
        MHLayout.setText(MHLayout.find(pc, 'highscoreText'), (rs ? 'BEST ' : '') + best);
        MHLayout.setText(MHLayout.find(pc, 'scoreText'), (rs ? 'SCORE ' : '') + b.score);
        var music = MHLayout.find(pc, 'musicOnBtn');
        var SND = rs ? ['OfficialSpriteCollection2/mc_snd_on', 'OfficialSpriteCollection2/mc_snd_off']
                     : ['OfficialSpriteCollection/btn_sound_on', 'OfficialSpriteCollection/btn_sound_off'];
        function musicLook() { setSprite(music, MHProfile.music() ? SND[0] : SND[1]); }
        musicLook();
        // trang thống kê
        var caught = [], k;
        for (k in b.caught) if (b.caught[k] > 0) caught.push(+k);
        caught.sort(function (x, y) { return MHData.monsters[y].tier - MHData.monsters[x].tier || x - y; });
        var pages = Math.max(1, Math.ceil(caught.length / 6)), cur = 0, total = 0;
        for (k = 0; k < caught.length; k++) total += b.caught[caught[k]];
        MHLayout.setText(MHLayout.find(pc, 'nextBtn/mcCaughtText'), 'CAUGHT x' + total);
        progress(MHLayout.find(sc, 'rewardProgress'), b.score);
        var cm = MHLayout.find(sc, 'caughtMonsters');
        function showPage() {
            if (cm) cm.setVisible(caught.length > 0);
            MHLayout.setText(MHLayout.find(sc, 'navigatePage/pageText'), (caught.length ? cur + 1 : 0) + '/' + (caught.length ? pages : 0));
            for (var i = 0; i < 6; i++) {
                var ic = MHLayout.find(cm, i ? 'MonsterInfoIcon (' + i + ')' : 'MonsterInfoIcon'), id = caught[cur * 6 + i];
                if (!ic) continue;
                ic.setVisible(id !== undefined);
                if (id === undefined) continue;
                var mon = MHData.monsters[id];
                setSprite(MHLayout.find(ic, 'monster'), 'PokemonCollection/' + id);
                fitMon(MHLayout.find(ic, 'monster'), id);
                var tb = MHLayout.find(ic, 'TierBg');
                if (tb && tb._vis) MHArt.tint(tb._vis, MHData.colors[TIER_COL[mon.tier]] || '#325687ff');
                var gb = MHLayout.find(ic, 'candyBarGrayBg');
                // reskin: thẻ bát giác đá viền vàng (mc_card) giữ màu, hạng nằm ở huy hiệu
                if (gb && gb._vis && !(gb._def && gb._def.mcCard)) MHArt.tint(gb._vis, tierBg(mon.tier));
                MHLayout.setText(MHLayout.find(tb, 'TextMeshPro'), MHRules.TIER_NAME[mon.tier]);
                MHLayout.setText(MHLayout.find(ic, 'multiplier'), 'x' + b.caught[id]);
            }
            var pa = MHLayout.find(sc, 'navigatePage/prevArrow'), na = MHLayout.find(sc, 'navigatePage/nextArrow');
            if (pa) pa.setOpacity(cur > 0 ? 255 : 90);
            if (na) na.setOpacity(cur < pages - 1 ? 255 : 90);
        }
        function wowPage() { if (cm) wowIcons(cm); }
        function go(pg) {
            // reskin: trang Pause gọn 848 x 696 (tâm y -34), trang Caught 944 x 1013 (tâm y -44) — mockup m3_pause / m3_caught
            if (rs) panelSize(p.find('frame'), pg ? 944 : 848, pg ? 1013 : 696, pg ? -44 : -34);
            pc.setVisible(pg === 0);
            if (sc) sc.setVisible(pg === 1);
            if (pg === 1) showPage();
        }
        p.bind({
            OnResumeButtonClicked: function () { p.close(); },
            OnQuitButtonClicked: function () {
                // PausePopupManager gốc: RESUME không có callback (chỉ đóng thoại, popup Pause vẫn mở); QUIT và
                // chạm nền là closeMethod -> thoát. Phím back = RESUME cho an toàn. Thoát qua quảng cáo chèn như hết
                // ván (CasualAds.roundEnded; thêm 10/10, gốc QUIT không có quảng cáo)
                dialog(L, { text: 'All unsaved progress will be lost. Are you sure you want to quit?',
                            ok: 'RESUME', cancel: 'QUIT', back: 'ok', leave: true,
                            onCancel: function () { L.exitToLobby(true); } });
            },
            OnArrowToStatisticClicked: function () { go(1); wowPage(); },
            OnArrowToPauseClicked: function () { go(0); },
            OnMusicButtonClicked: function () {
                var on = !MHProfile.music();
                MHProfile.setMusic(on);
                MHProfile.setSound(on);
                if (on) MHSound.refreshMusic(); else MHSound.stopMusic();
                musicLook();
            },
            OnStatisticNextPage: function () { if (cur < pages - 1) { cur++; showPage(); wowPage(); } },
            OnStatisticPrevPage: function () { if (cur > 0) { cur--; showPage(); wowPage(); } }
        });
        p.onBack = function () { p.close(); };
        go(page || 0);
        // wow 05/11: biểu tượng PAUSE bung, dải ZONE / BEST / SCORE + nút bung so le, điểm đếm lên, RESUME thở
        var F = MH_FX, W = MHLayout;
        W.popIn(MHLayout.find(pc, 'topIcon'), F.body0 - 0.04, { from: 0.4 });
        W.stagger([MHLayout.find(pc, 'mcStrip'), MHLayout.find(pc, 'musicOnBtn'), MHLayout.find(pc, 'endgameBtn'),
                   MHLayout.find(pc, 'nextBtn')], F.body0, F.step * 0.6);
        W.popBreathe(MHLayout.find(pc, 'resumeBtn'), F.body0 + F.step);
        W.count(p.node, MHLayout.find(pc, 'scoreText'), b.score, { delay: F.body0, fmt: function (v) { return (rs ? 'SCORE ' : '') + v; } });
        if (page === 1) wowPage();
        return p;
    }
    /** Thẻ quái đã bắt trên trang thống kê hiện lần lượt (mở trang / đổi trang). */
    function wowIcons(cm) {
        var list = [];
        for (var i = 0; i < 6; i++) list.push(MHLayout.find(cm, i ? 'MonsterInfoIcon (' + i + ')' : 'MonsterInfoIcon'));
        MHLayout.stagger(list, MH_FX.body0, 0.04, { from: 0.4 });
    }

    // ------------------------------------------------------------------ DialogFragmentPopup
    var FACES = ['Graceful', 'Telling', 'Offer'];
    /**
     * DialogFragmentPopupManager gốc. o = {text, ok, cancel (bỏ trống = một nút), onOk, onCancel, mood, layer, back}.
     * Nút xanh = ok (phải), nút xám = cancel (trái); một nút thì dùng nút xanh dương giữa (confirmBtn).
     * onCancel = closeMethod gốc: chạy khi bấm cancel VÀ khi chạm nền (nền 3200 px phủ cả hộp thoại, chỉ trừ nút) —
     * thoại QUIT trong trận chạm nền là thoát thật như gốc. mood = nét mặt cậu bé (0 Graceful, 1 Telling - mặc định,
     * 2 Offer nháy mắt). layer = popupUILayer gốc (MHLayout.Popup). Phím back như chạm nền; back: 'ok' thì như nút ok.
     * first = đúng thứ tự gốc (gọi callback TRƯỚC rồi mới ClosePopup): callback trả false = callback gốc ném lỗi giữa chừng,
     * thoại đứng nguyên, bấm lại được.
     * Wow 05/11: chân dung trượt vào, lời thoại + linh vật + nút bung so le, nút chính (o.main 'ok' mặc định / 'cancel') thở;
     * o.leave (hỏi thoát game / bỏ trận) thêm quầng tia vàng xoay chậm sau chân dung + lấp lánh quanh khung.
     */
    function dialog(host, o) {
        var p = new MHLayout.Popup(host, 'dialogfragmentpopup', { layer: o.layer });
        if (host.pushPopup) host.pushPopup(p);
        var two = !!o.cancel, mood = o.mood === undefined ? 1 : o.mood;
        for (var f = 0; f < FACES.length; f++) p.show('dialogBg/picFrame/face/' + FACES[f], f === mood);
        p.show('dialogBg/confirmBtn', !two);
        p.show('dialogBg/ConfirmAndCancelBtns', two);
        p.text('dialogBg/contentText', o.text || '');
        if (two) {
            p.text('dialogBg/ConfirmAndCancelBtns/confirmBtn (1)/btnTextConfirm2', o.ok || 'OK');
            p.text('dialogBg/ConfirmAndCancelBtns/cancerBtn/btnTextCancer2', o.cancel);
        } else {
            p.text('dialogBg/confirmBtn/btnTextStandalone', o.ok || 'OK');
        }
        var done = function (fn) {
            if (o.first) return function () { if (p.closed || (fn && fn() === false)) return; p.close(); };
            return function () { if (p.closed) return; p.close(); if (fn) fn(); };
        };
        // nền đăng ký TRƯỚC nút (bind theo thứ tự cây prefab) nên nút được ưu tiên khi chạm trùng
        p.bind({ OnConfirmBtnClicked: done(o.onOk), OnCancelBtnClicked: done(o.onCancel), OnBackgroundClicked: done(o.onCancel) });
        p.onBack = done(o.back === 'ok' ? o.onOk : o.onCancel);
        dialogWow(p, two, o);
        return p;
    }
    function dialogWow(p, two, o) {
        var F = MH_FX, W = MHLayout, db = p.find('dialogBg'), pic = p.find('dialogBg/picFrame');
        W.slideIn(pic, 0, -150, 0, 0.32);
        W.popIn(p.find('dialogBg/contentText'), F.body0, { from: 0.5 });
        W.popIn(p.find('dialogBg/mons'), F.body0 + 0.05, { from: 0.3 });
        var ok = two ? p.find('dialogBg/ConfirmAndCancelBtns/confirmBtn (1)') : p.find('dialogBg/confirmBtn');
        var no = two ? p.find('dialogBg/ConfirmAndCancelBtns/cancerBtn') : null, main = o.main === 'cancel' && no ? no : ok;
        if (no) W.popIn(no, F.body0 + F.step, main === no ? { then: function () { W.breathe(no, true); } } : null);
        W.popIn(ok, F.body0 + F.step * (no ? 2 : 1), main === ok ? { then: function () { W.breathe(ok, true); } } : null);
        if (!o.leave || !db || !pic) return;
        // quầng tia (kit Codex màn nở trứng) sau chân dung: hiện dần rồi xoay chậm mãi; lấp lánh quanh khung thoại
        var rays = W.glowSprite(F.raysSp, '#ffe2a0ff', 470), k = rays._k;
        rays.setPosition(pic.getPositionX(), pic.getPositionY());
        rays.setOpacity(0);
        rays.setScale(k * 0.6);
        db.addChild(rays, pic.getLocalZOrder() - 1);
        MHLayout.restamp(rays);
        rays.runAction(cc.spawn(cc.fadeTo(0.4, 150), cc.scaleTo(0.4, k).easing(cc.easeBackOut())));
        rays.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
        // đợt 14: bóng thoại = con mcBubble (9-slice nới rộng, ảnh cũ của dialogBg ẩn) -> lấp lánh quanh bóng mới
        var bub = p.find('dialogBg/mcBubble'), bn = bub && bub._vis ? bub : db;
        var bb = bn._vis ? bn._vis.getBoundingBox() : null;
        var ox = bn === db ? 0 : bn.getPositionX(), oy = bn === db ? 0 : bn.getPositionY();
        if (bb) W.twinkleBox(db, ox + bb.x + bb.width / 2, oy + bb.y + bb.height / 2, bb.width, bb.height, 6, { d: 46, z: 3000 });
        W.twinkle(db, pic.getPositionX() - 110, pic.getPositionY() + 120, 0.5, { d: 54, z: 3000 });
    }

    // ------------------------------------------------------------------ rương quà trong trận (thêm 10/10)
    /**
     * Chạm hộp quà của MHBattleLayer._giftShow: thoại mời tầng 0 mặt Offer, một nút icon video (như đảo gem free ở sảnh;
     * chạm nền / back là thôi). Video như hồi sinh nửa: BlackCover ngay dưới tầng 1. Xem hết: +1 item trận ngẫu nhiên
     * (MHRules.giftItem), thoại SUCCESS tầng 1 kèm tên item (chữ thẻ BuyItemPopup gốc); OK / chạm nền -> sfx_buy_gem + ô
     * item trên thanh nảy (L.itemGot). Bỏ ngang: gỡ lớp phủ. Không mở được video: lớp phủ tự hết giờ.
     */
    function gift(L) {
        dialog(L, { text: 'Watch a video to get a free item!', ok: '<sprite=2>', mood: 2,
                    onOk: function () {
                        var cover = blackCover(L, MHLayout.layerZ(L, 1) - 1);
                        rewarded(function (got, shown) {
                            if (!shown) return;
                            if (!got) { cover.close(); return; }
                            cover.hold();
                            var k = MHRules.giftItem(Math.random);
                            MHProfile.addItem(k, 1);
                            var take = function () { cover.close(); MHSound.play('sfx_buy_gem'); L.itemGot(k); };
                            dialog(L, { text: "You've watched a video and received 1" + MHArt.NBSP + MHRules.ITEM_NAME[k] + '!',
                                        ok: 'OK', layer: 1, onOk: take, onCancel: take });
                        }, true);
                    } });
    }

    // ------------------------------------------------------------------ ITEMS / EMERGENCY
    function items(L, emergency) {
        var p = L.pushPopup(new MHLayout.Popup(L, 'useitempopup'));
        var c = p.find('frame/Content');
        MHLayout.setText(MHLayout.find(c, 'TitleText'), emergency ? 'EMERGENCY!!!' : 'ITEMS');
        if (!emergency) MHLayout.setText(MHLayout.find(c, 'resumeBtn/resumeText (1)'), 'RESUME');
        var names = ['item', 'item (1)', 'item (2)'];
        // ItemInUseItemPopup.Init: còn item thì USE + nút nảy; hết thì BUY, nút đứng yên, icon tô lockedColor. ĐỢT 16 (máy v54):
        // hết item nút thật ra mở ITEM SHOP xem video (đợt 13 bỏ IAP) -> nhãn "<icon video> GET" thay "BUY" (nút hành động kèm icon)
        function refresh() {
            for (var k = 0; k < 3; k++) {
                var it = MHLayout.find(c, names[k]), n = MHProfile.itemCount(k);
                MHLayout.setText(MHLayout.find(it, 'itemQuantity'), 'x' + n);
                MHLayout.setText(MHLayout.find(it, 'desc'), loc('ITEM_DESC_' + k));
                MHLayout.setText(MHLayout.find(it, 'useButton/useBtnActive/useText'), n > 0 ? 'USE' : '<sprite=2> GET');
                MHLayout.bounce(MHLayout.find(it, 'useButton/useBtnActive'), n > 0);
                if (it && it._vis) MHArt.tint(it._vis, n > 0 ? '#ffffffff' : MHData.colors.lockedColor);
            }
        }
        refresh();
        for (var k = 0; k < 3; k++) (function (k) {
            var it = MHLayout.find(c, names[k]);
            p.on(MHLayout.find(it, 'useButton'), function () {
                if (MHProfile.itemCount(k) > 0) {
                    p.close();
                    L.useItem(k);
                    return;
                }
                if (typeof MHLobbyPopups !== 'undefined' && MHLobbyPopups.buyItem) {
                    MHLobbyPopups.buyItem(L, k, function () { refresh(); L._refreshItems(); });
                } else toast('Not enough items');
            });
        })(k);
        p.on(MHLayout.find(c, 'resumeBtn'), function () { p.close(); });
        p.onBack = function () { p.close(); };
        MHSound.play('sfx_skill_ready');
        // wow 05/11: tiêu đề bung, 3 item + RESUME bung so le (nút USE còn item đã nảy sẵn theo gốc)
        var F = MH_FX;
        MHLayout.popIn(MHLayout.find(c, 'TitleText'), F.body0 - 0.04, { from: 0.4 });
        MHLayout.stagger([MHLayout.find(c, 'item'), MHLayout.find(c, 'item (1)'), MHLayout.find(c, 'item (2)'),
                          MHLayout.find(c, 'resumeBtn')], F.body0, F.step);
        return p;
    }

    // ------------------------------------------------------------------ GAME OVER (hồi sinh)
    /**
     * GameoverRevivePopupManager.SetupDialog gốc: mốc thưởng đầu tiên chưa tới (rewardthreshold) mà mốc > 0 và thiếu dưới
     * 26 điểm -> "{0} more to the {1} reward!"; không thì thiếu dưới 26 điểm tới kỷ lục -> "{0} more to beat your best
     * score!"; không thì phá kỷ lục -> "NEW BEST SCORE!!!"; còn mốc chưa tới -> "Almost reach the {0} reward!"; đã qua mọi
     * mốc -> "YOU ARE AWESOME!!!".
     */
    function gameoverText(score, best) {
        var ord = '', none = true, i;
        for (i = 0; i < TH.length; i++) {
            if (score >= TH[i]) continue;
            ord = ordinal(i + 1);
            if (TH[i] > 0) {
                none = false;
                if (TH[i] - score < 26) return (TH[i] - score) + ' more to the ' + ord + ' reward!';
            }
            break;
        }
        if (score < best && best - score < 26) return (best - score) + ' more to beat your best score!';
        if (best < score) return 'NEW BEST SCORE!!!';
        if (!none) return 'Almost reach the ' + ord + ' reward!';
        return 'YOU ARE AWESOME!!!';
    }
    /**
     * Init gốc, nút xN GEMS (chỉ khi đã hồi sinh và có video): N = Random.Range(2, max + 1), max = 5 khi gem kiếm trong trận
     * < 3, không thì 3 khi gemBonusIngame < 5 (luôn vậy, bonus luôn 0), không thì 2; extra = N x kiếm - kiếm.
     */
    function gemMultiplier(earned, bonus, rng) {
        var max = earned < 3 ? 5 : (bonus < 5 ? 3 : 2), n = MHRules.randInt(rng || Math.random, 2, max + 1);
        return { n: n, extra: n * earned - earned, text: 'x' + n + ' GEMS\n<size=75%>(Get ' + n * earned + '<sprite=0>)' };
    }
    /**
     * GameoverRevivePopupManager gốc (tầng 0). Init: nhạc 0,1, sfx_victory, "Zone N", BEST = max(điểm, kỷ lục), NEW! khi
     * kỷ lục < điểm. Chưa hồi sinh: Half revive (khi có video), Full revive giá fullreviveprice[khu], END GAME ở
     * RevivableQuitBtnPos. Đã hồi sinh: có video thì nút xN GEMS (gemMultiplier) và END GAME ở RevivableQuitBtnPos, không có
     * thì END GAME xuống UnrevivableQuitBtnPos. Phím back không làm gì.
     * Thêm 10/10 (anh duyệt): chưa hồi sinh mà có gem kiếm trong trận + có video thì bấm END GAME lần đầu chuyển sang bố cục
     * đã hồi sinh (ẩn Half / Full, hiện xN GEMS) — ba hàng không đủ chỗ hiện cùng lúc (nút 131 px, hàng cách 67-79 px).
     * Half revive / xN GEMS: sfx_click_positive, BlackCover ngay dưới tầng 1, xem video. Xem hết hay bỏ ngang
     * (FinishWatchAds): ẩn cả hai nút video, gỡ lớp phủ. Xem hết:
     *   - Half: thoại tầng 1 SUCCESS "You've watched a video and revived." — OK, chạm nền hay back đều
     *     OnWatchAdsToHalfReviveSuccessfully: sfx_click_positive, Revive((số thành viên + 1) / 2), đóng popup.
     *   - xN: gem bay từ nút về thanh gem (AddGemIncrement tầm 1 m, sinh trước popup rồi lọt sau lớp tối), cộng hồ sơ ngay
     *     (AddSmallNumOfGem, không vào gem kiếm trong trận), sfx_drop_gem. Không toast. Thanh "+N" chạy "+kiếm" -> "+N x kiếm"
     *     rồi GIỮ (sửa 12/10, anh: "+12 xem x3 phải hiện +36"; gốc loé số ví rồi về "+kiếm") — phần thêm chỉ để hiện
     *     (L.gemShow qua MHBattleLayer._gemHost), gemEarned / gemBonus (SetAverageGem của Pick and keep) giữ nguyên.
     * Full revive: thiếu gem -> sfx_not_enough_gem + BuyGemPopup tầng 1 "Missing N gems!"; đủ -> sfx_click_positive, trừ gem,
     * Revive(số thành viên), đóng popup.
     * Hai lỗi gốc đã sửa (anh 09/10): khu 9-11 gốc đọc giá vượt mảng, Init ném giữa chừng (giá chữ prefab "300", hồi miễn
     * phí, video không ăn) — clone lấy giá phần tử cuối (MHRules.fullRevivePrice); Revive gốc rút ô trượt qua ô cuối thì
     * ném, hồi sinh hụt — clone quay vòng về ô 0 (MHBattle._reviveSlots).
     */
    function gameOver(L, e) {
        var b = L.b, zone = L.zone, score = e.score, best0 = MHProfile.best(zone), revived = b.revived;
        var p = L.pushPopup(new MHLayout.Popup(L, 'gameoverrevivepopup'));
        MHSound.musicVolume(0.1);      // nhạc nhỏ 0,1 tới khi về sảnh (gốc không trả lại)
        MHSound.play('sfx_victory');
        var c = p.find('frame (1)/Content');
        MHLayout.setText(MHLayout.find(c, 'best/bestScoreZone (1)'), 'Zone ' + (zone + 1));
        MHLayout.setText(MHLayout.find(c, 'highscoreText'), String(Math.max(score, best0)));
        MHLayout.setText(MHLayout.find(c, 'scoreText'), String(score));
        var nl = MHLayout.find(c, 'newLabel');
        if (nl) nl.setVisible(best0 < score);   // nhấp nhô: FloatingUpDownEffect do MHLayout tự chạy
        var ad = adReady(), price = 0, multi = null, offer = false;
        var half = MHLayout.find(c, 'HalfReviveObject'), full = MHLayout.find(c, 'FullReviveObject');
        var mBtn = MHLayout.find(c, 'MultipleGemBtn'), endBtn = MHLayout.find(c, 'endgameBtn');
        function endAt(name) { var q = MHLayout.find(c, name); if (endBtn && q) endBtn.setPosition(q.getPosition()); }
        if (half) half.setVisible(!revived && ad);
        if (full) full.setVisible(!revived);
        if (mBtn) mBtn.setVisible(revived && ad);
        if (!revived) {
            endAt('RevivableQuitBtnPos');
            price = MHRules.fullRevivePrice(zone);
            MHLayout.setText(MHLayout.find(full, 'reviveBtn/costText'), String(price));
        } else if (ad) {
            endAt('RevivableQuitBtnPos');
            showMulti();
        } else endAt('UnrevivableQuitBtnPos');
        compact();
        /**
         * ĐỢT 16 (rà theo DEFEATED lần 2): không còn hàng nào (đã hồi sinh + không video, hay vừa xem xong xN GEMS) -> END GAME
         * lên UnrevivableQuitBtnPos ngay dưới SCORE, khung cắt bớt OVER_CUT ở ĐÁY (giữ mép trên: hình 9-slice dời lên nửa
         * phần cắt, đinh dưới theo đáy, đinh hai bên theo giữa), thoại thợ săn lên theo đáy khung — hết khoảng trống to dưới nút.
         */
        function compact() {
            if ((half && half.isVisible()) || (full && full.isVisible()) || (mBtn && mBtn.isVisible())) return;
            endAt('UnrevivableQuitBtnPos');
            var fr = p.find('frame (1)'), d = OVER_CUT;
            if (!fr || !fr._def || !fr._def.dim || fr._cut) return;
            fr._cut = true;
            MHLayout.sliceSize(fr, fr._def.dim[0], fr._def.dim[1] - d);
            if (fr._vis) fr._vis.setPositionY(fr._vis.getPositionY() + d / 2);
            var sb = MHLayout.find(fr, 'mcStudB'), db = p.find('dialogBg (1)');
            if (sb) sb.setPositionY(sb.getPositionY() + d);
            ['mcStudL', 'mcStudR'].forEach(function (n) { var s = MHLayout.find(fr, n); if (s) s.setPositionY(s.getPositionY() + d / 2); });
            if (db) db.setPositionY(db.getPositionY() + d);
        }
        function showMulti() {
            multi = gemMultiplier(b.gems, b.gemBonus);
            MHLayout.setText(MHLayout.find(mBtn, 'multipleGemText'), multi.text);
        }
        p.text('dialogBg (1)/contentText', gameoverText(score, best0));
        progress(p.find('dialogBg (1)/rewardProgress (1)'), score);
        overWow();
        /**
         * Wow 05/11: huy hiệu GAME OVER bung + loé, BEST / SCORE đếm lên, NEW! bung sau số, hàng hồi sinh / nút bung so le,
         * nút của hàng đầu (hồi sinh nửa đội nếu có video, không thì cả đội / xN GEMS) thở, thoại thợ săn trượt lên.
         */
        function overWow() {
            var F = MH_FX, W = MHLayout, top = MHLayout.find(c, 'topIcon'), rows = [half, mBtn, full, endBtn], live = [], i;
            W.popIn(top, F.body0 - 0.06, { from: 0.3 });
            if (top) W.glowFlash(c, top.getPositionX(), top.getPositionY(), 560, F.body0 + 0.04, { op: 170, z: top.getLocalZOrder() - 1 });
            W.count(p.node, MHLayout.find(c, 'highscoreText'), Math.max(score, best0), { delay: F.body0 });
            W.count(p.node, MHLayout.find(c, 'scoreText'), score, { delay: F.body0 + 0.08 });
            if (nl && nl.isVisible()) W.popIn(nl, F.body0 + F.countT + 0.1, { from: 0.2, over: 1.25 });
            for (i = 0; i < rows.length; i++) if (rows[i] && rows[i].isVisible()) live.push(rows[i]);
            W.stagger(live, F.body0 + 0.04, F.step);
            var mainBtn = live.length && live[0] !== endBtn ? MHLayout.find(live[0], 'reviveBtn') : null;
            if (mainBtn) W.popBreathe(mainBtn, F.body0 + 0.04 + F.step);
            W.slideIn(p.find('dialogBg (1)'), F.body0, 0, -420, 0.38);
        }

        var cover = null;
        function members() { var n = 0; for (var i = 0; i < 4; i++) if (b.member(i)) n++; return n; }
        function finishAds() {
            if (half) half.setVisible(false);
            if (mBtn) mBtn.setVisible(false);
            if (cover) { cover.close(); cover = null; }
            compact();
        }
        function watch(onDone) {
            MHSound.play('sfx_click_positive');
            cover = blackCover(L, MHLayout.layerZ(L, 1) - 1);
            rewarded(function (got, shown) {
                if (!shown || p.closed) return;
                finishAds();
                if (got) onDone();
            }, true);
        }
        function halfDone() {
            MHSound.play('sfx_click_positive');
            b.revive((members() + 1) >> 1);
            p.close();
        }
        p.bind({
            OnHalfReviveBtnClicked: function () {
                watch(function () {
                    dialog(L, { text: "You've watched a video and revived.", ok: 'OK', layer: 1, first: true,
                                onOk: halfDone, onCancel: halfDone });
                });
            },
            OnFullReviveBtnClicked: function () {
                var have = MHProfile.gems();
                if (have < price) {
                    MHSound.play('sfx_not_enough_gem');
                    missingGems(L, price - have, 1);
                    return;
                }
                MHSound.play('sfx_click_positive');
                MHProfile.spendGems(price);
                b.revive(members());
                p.close();
            },
            OnMultipleGemBtnClicked: function () {
                watch(function () {
                    // AddGemIncrement(vị trí nút - 3 m z, extra, extra, 1 m): gem sinh trước popup, bay về thanh gem; không
                    // có `run` nên móc gemAdding của trận cộng extra vào số "+N" (chỉ hiện) — thanh chạy +kiếm -> +N x kiếm
                    L.gem.add(mBtn, multi.extra, multi.extra, 1.0, { z: p.z + 1, dropAt: 0.73, dropZ: 25 });
                    MHProfile.addGems(multi.extra);
                    MHSound.play('sfx_drop_gem');
                });
            },
            OnEndgameBtnClicked: function () {
                // thêm 10/10 (anh duyệt): thua lần đầu (chưa hồi sinh) mà nhặt được gem và có video thì END GAME chưa
                // kết thúc ngay — popup chuyển sang đúng bố cục gốc của lần thua sau hồi sinh: hàng xN GEMS + END GAME
                if (!revived && !offer && mBtn && b.gems > 0 && adReady()) {
                    offer = true;
                    if (half) half.setVisible(false);
                    if (full) full.setVisible(false);
                    showMulti();
                    mBtn.setVisible(true);
                    MHLayout.popIn(mBtn, 0);
                    MHLayout.popBreathe(MHLayout.find(mBtn, 'reviveBtn'), 0.1);
                    return;
                }
                p.close();
                finishRun(L);
            }
        });
        p.onBack = function () {};
        return p;
    }
    /**
     * OnEndgameBtnClicked gốc: kỷ lục cũ < điểm và điểm > 79 -> bật cờ voteGamePopupFlag (sảnh mời Rate); SetBestscore;
     * GetNumOfPick() < 1 (điểm < 20) -> về StartScene; không thì OnEndTheAdventure_gameover (Pick and keep). Gem kiếm trong
     * trận đã vào hồ sơ lúc nhặt (AddSmallNumOfGem); trung bình gem ghi lúc mở Pick and keep (SetAverageGem).
     */
    function finishRun(L) {
        if (L._finished) return;
        L._finished = true;
        var r = L.b.results();
        if (MHProfile.best(L.zone) < r.score && r.score > 79) MHProfile.voteFlag(true);
        MHProfile.setBest(L.zone, r.score);
        if (MHRules.pickCount(r.score) >= 1 && typeof MHPickKeep !== 'undefined') MHPickKeep.open(L, r);
        else L.exitToLobby(true);
    }
    /** Thiếu gem: mở thẳng BuyGemPopup "Missing N gems!" (BuyGemPopupData gốc, tầng layer) như OutOfGemPopup gốc. */
    function missingGems(host, n, layer) {
        if (typeof MHLobbyPopups !== 'undefined' && MHLobbyPopups.buyGem) { MHLobbyPopups.buyGem(host, n, layer); return; }
        dialog(host, { text: loc('MISSING_GEM', n).replace('\n', ' '), ok: 'OK' });
    }

    return {
        loc: loc, toast: toast, adReady: adReady, rewarded: rewarded, setSprite: setSprite, progress: progress, gift: gift,
        pause: pause, panelSize: panelSize, fitMon: fitMon, dialog: dialog, items: items, gameOver: gameOver, finishRun: finishRun, missingGems: missingGems,
        blackCover: blackCover, gameoverText: gameoverText, gemMultiplier: gemMultiplier,
        TIER_COL: TIER_COL, tierBg: tierBg
    };
})();
