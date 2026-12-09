// FILE: src/jsGames/MonsterHunter/MHTourMap.js
/**
 * MHTourMap — bản đồ Mining (UIPrefab/TournamentMapPopup + TournamentMapPopupManager / TourMapIslandBehavior gốc), tầng 2,
 * mở / đóng không hiệu ứng. Mở từ đảo "MINING AREA N" ở sảnh, hoặc tự mở khi vừa về sảnh từ trận Mining (lastScene 2).
 *   open(host)   host = MHLobby (startMining, hy, pushPopup)
 * Đảo 1..10 xếp dọc cách 5,2 m, đảo 1 (huy chương vàng) trên cùng; quái chính đảo r đứng trên đảo theo bán kính hạng + 0,4 m.
 * Đảo r là đối thủ khi đang hạng r + 1. Kéo cột đảo rồi thả: hút về đảo gần kiếm chéo nhất (0,15 s), bảng REWARD đổi theo
 * đảo (dấu đã nhận khi đã hạ đảo đó). MINE!: đảo của hạng hiện tại chưa ở giữa thì trượt tới 0,4 s rồi vào trận. Video
 * "START WITH +50 shields" (chỉ hiện khi có video lúc mở): xem hết -> vào trận với khiên 50.
 * Gốc dùng lại một bản popup suốt phiên sảnh: mở lại giữ đảo đang xem (host._tm); clone dựng mới mỗi lần nên đảo luôn
 * đúng mùa (gốc mở lại sau nửa đêm giữ hình quái mùa cũ — lỗi gốc, đã sửa).
 */
var MHTourMap = (function () {
    var B = MHBattlePopups, T = MHTour;
    var ISLAND_H = 520;      // islandHeight 5,2 m
    var VIS_M = 5.15;        // visibleAreaLength (m)
    var FOCUS_TAG = 7411;
    var MEDALS = ['wood medal', 'bronze medal', 'silvel medal', 'gold medal'];
    var MINE_DX = 196;       // reskin: tâm nút MINE / WATCH khi đứng cạnh nhau (rộng 367 đơn vị)

    /**
     * TourMapIslandBehavior.Init(hạng đảo, quái): hình PokemonCollection/id; tắt cả 4 huy chương rồi bật vàng (1) / bạc (2) /
     * đồng (3) / gỗ "{n}<sup>th"; quái đặt cao bán kính hạng + 0,4 m so với đảo.
     */
    function islandInit(w, br, id) {
        var m = MHLayout.find(w, 'monster'), i;
        B.setSprite(m, 'PokemonCollection/' + id);
        for (i = 0; i < MEDALS.length; i++) { var x = MHLayout.find(w, MEDALS[i]); if (x) x.setVisible(false); }
        var md = MHLayout.find(w, br === 1 ? 'gold medal' : br === 2 ? 'silvel medal' : br === 3 ? 'bronze medal' : 'wood medal');
        if (md) md.setVisible(true);
        if (br > 3) MHLayout.setText(MHLayout.find(md, 'medalRankText'), br + '<sup>th');
        if (m) m.setPositionY((MHRules.radius(MHData.monsters[id].tier) + 0.4) * 100);
    }

    function open(host) {
        var layer = 2, LOWEST = T.LOWEST;
        var p = MHLobbyPopups.open(host, 'tournamentmappopup', { layer: layer, effect: false });
        MHLayout.fitLayouts(p.node, host.hy);
        MHLayout.cover(p.node, host.hy);
        var lay = p.find('Layout'), dlg = p.find('rewardDialog'), anchor = p.find('crossSword');
        var area = p.find('allislandsScrollArea'), cont = MHLayout.find(area, 'container');
        var sample = MHLayout.find(cont, 'islandWrapper'), congrats = MHLayout.find(cont, 'congratsText');
        var noti = p.find('noti'), btns = p.find('gradient and btns/allButtons');
        var adsBtn = MHLayout.find(btns, 'btn ads bonus');
        var rewardText = MHLayout.find(dlg, 'reward text'), recv = MHLayout.find(dlg, 'receivedMark');
        var S = host._tm, busy = false, cur = 1;

        // Init: tắt bảng báo, nút video theo video lúc mở, CheckNewTournamentSeason
        if (noti) noti.setVisible(false);
        if (adsBtn) adsBtn.setVisible(B.adReady());
        // reskin 09/11 (BRIEF_0911 mục 14): MINE (cuốc) + WATCH teal cùng tờ Codex — có video thì hai nút cạnh nhau
        var mineBtn = MHLayout.find(btns, 'btn battle');
        if (mineBtn && adsBtn && adsBtn._def && adsBtn._def.sp === 'OfficialSpriteCollection2/mc_btn_watch') {
            var two = adsBtn.isVisible();
            mineBtn.setPosition(two ? -MINE_DX : 0, 0);
            adsBtn.setPosition(two ? MINE_DX : 0, 0);
        }
        var ns = T.checkNewSeason();
        if (ns && noti) {
            noti.setVisible(true);
            MHLayout.setText(MHLayout.find(noti, 'Content/topIcon/notiTitleText'), 'ARENA ' + ns.area);
            MHLayout.setText(MHLayout.find(noti, 'Content/notiContentText'), ns.promoted
                ? 'Congratulation!\nYou have been promoted to Mining Area ' + ns.area +
                  '!\n\n\n<size=80%>The higher the Area,\nThe more Gems you can mine!'
                : 'New season has started!\nReach rank 1 to be promoted to Mining Area ' + (ns.area + 1) +
                  '!\n\n\n<size=80%>The higher the Area,\nThe more Gems you can mine!');
            MHLayout.setText(MHLayout.find(noti, 'Content/notiBtn/notiBtnText'), ns.promoted ? 'YEAH!' : "Let's go!");
        }
        MHLayout.setText(MHLayout.find(lay, 'arenaText'), (MHLayout.find(lay, 'arenaText/mcArea') ? 'AREA ' : 'Area ') + T.area());
        if (congrats) congrats.setVisible(false);
        // đảo: mẫu là đảo 1, bản sao r = 2..10 cùng cha, thấp dần 5,2 m
        var info = T.info(), isl = [null, sample], r;
        islandInit(sample, 1, info.m[1]);
        for (r = 2; r < LOWEST; r++) {
            var c = MHLayout.build(sample._def);
            cont.addChild(c, sample.getLocalZOrder());
            c.setPosition(sample.getPositionX(), sample.getPositionY() - (r - 1) * ISLAND_H);
            MHLayout.restamp(c);
            islandInit(c, r, info.m[r]);
            isl.push(c);
        }
        var y0 = cont.getPositionY();
        var range = ISLAND_H * (LOWEST - 2) - VIS_M * 100;     // ContentLength 46,8 m - visibleAreaLength

        /** SetRewardDialog: "N <sprite=0>" của đảo, dấu đã nhận khi hạng hiện tại <= đảo (đã hạ). */
        function rewardDlg(br) {
            MHLayout.setText(rewardText, T.reward(T.info(), br) + ' <sprite=0>');
            if (recv) recv.setVisible(T.info().r <= br);
        }
        /** SetFocusIsland: container về chỗ đảo br (ngay / DOLocalMove OutQuad). Gốc không huỷ lần trượt trước (hai lần
         *  trượt giành nhau) — clone dừng lần cũ. */
        function focus(br, now, dur) {
            var to = y0 + ISLAND_H * (br - 1);
            cont.stopActionByTag(FOCUS_TAG);
            if (now) cont.setPositionY(to);
            else {
                var a = cc.moveTo(dur, cont.getPositionX(), to).easing(cc.easeQuadraticActionOut());
                a.setTag(FOCUS_TAG);
                cont.runAction(a);
            }
            rewardDlg(br);
            cur = br;
            S.cur = br;
        }
        /**
         * InitFocusIsland: hạng 1 -> đảo 1 + chữ CONGRATULATION (cờ 5 giữ nguyên); không thì đảo hạng - 1, vừa lên hạng (cờ 5)
         * thì đặt ở đảo vừa hạ, tắt cờ, ẩn nút + bảng thưởng, 0,4 s sau trượt 1 s tới đảo kế, 1 s nữa hiện lại.
         */
        function initFocus() {
            var br = T.rank() - 1, up = MHProfile.tip('tourUp');
            if (congrats) congrats.setVisible(br === 0);
            if (br === 0) { focus(1, true); return; }
            if (up) br = Math.min(br + 1, LOWEST - 1);
            focus(br, true);
            if (!up) return;
            MHProfile.setTip('tourUp', false);
            if (btns) btns.setVisible(false);
            if (dlg) dlg.setVisible(false);
            p.node.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () { focus(br - 1, false, 1.0); }),
                cc.delayTime(1.0), cc.callFunc(function () {
                    if (btns) btns.setVisible(true);
                    if (dlg) dlg.setVisible(true);
                })));
        }
        if (!S || ns) {
            S = host._tm = { cur: 1, pct: 0 };
            initFocus();
        } else {
            if (congrats) congrats.setVisible(T.rank() === 1);
            focus(S.cur, true);
        }
        /** FindNearestBattleRankToAnchor: đảo có y thế giới gần kiếm chéo nhất (bằng nhau giữ đảo số nhỏ). */
        function nearest() {
            var fy = anchor.convertToWorldSpace(cc.p(0, 0)).y, best = 1, bd = -1;
            for (var k = 1; k < LOWEST; k++) {
                var dy = Math.abs(fy - isl[k].convertToWorldSpace(cc.p(0, 0)).y);
                if (bd < 0 || dy < bd) { bd = dy; best = k; }
            }
            return best;
        }
        // cuộn (tk2dUIScrollableArea trục dọc, vùng chạm 412 x 1521 px): kéo theo ngón, quá đầu nặng dần; thả là OnStopScrolling
        var box = area._hit, drag = null;
        p.scope.drag = {
            began: function (pt) {
                if (busy) return false;
                var lp = area.convertToNodeSpace(pt);
                if (!box || Math.abs(lp.x - box[0]) > box[2] / 2 || Math.abs(lp.y - box[1]) > box[3] / 2) return false;
                cont.stopActionByTag(FOCUS_TAG);
                drag = { y: lp.y, c0: cont.getPositionY() - y0, on: false };
                return true;
            },
            moved: function (pt) {
                if (!drag) return;
                var md = area.convertToNodeSpace(pt).y - drag.y;
                if (!drag.on && Math.abs(md) > 2) drag.on = true;
                if (!drag.on) return;
                if (S.pct < 0 || S.pct > 1) md *= 0.5;
                var d = drag.c0 + md;
                if (d < 0) { d += d / VIS_M * -0.5; if (d > 0) d = 0; }
                else if (d > range) { d += (d - range) / VIS_M * -0.5; if (d < range) d = range; }
                var pc = range ? d / range : 0;
                if (pc !== S.pct) { S.pct = pc; cont.setPositionY(y0 + d); }
            },
            ended: function () {
                if (!drag) return;
                drag = null;
                focus(nearest(), false, 0.15);
            }
        };
        /** LoadTournamentSceneCmd (MHController.startMining): lastScene = 2, nạp MiningScene. Gốc bấm MINE! hai lần trong
         *  0,4 s là nạp hai lần — clone khoá sau lần đầu. */
        function go() {
            busy = true;
            host.startMining();
        }
        p.bind({
            OnCloseBtnClicked: function () { if (!busy) p.close(); },
            OnNotiBtnClicked: function () { if (noti) noti.setVisible(false); },
            // OnBattleBtnClicked: đảo của hạng hiện tại (hạng 1: đảo 1) chưa ở giữa thì trượt 0,4 s rồi vào trận
            OnBattleBtnClicked: function () {
                if (busy) return;
                var br = T.info().r - 1;
                if (br === 0) br = 1;
                if (cur !== br) {
                    busy = true;
                    focus(br, false, 0.4);
                    p.node.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(go)));
                } else go();
            },
            // OnAdsBtnClicked: không có video -> thoại tầng 3; có -> BlackCover + xem video; xem hết -> khiên 50 rồi vào trận
            // (không trượt đảo), bỏ ngang -> gỡ lớp phủ. Gốc đặt lớp phủ ở tầng 1 (dưới bản đồ tầng 2: không thấy, không
            // chặn chạm) — lỗi gốc, đã sửa: trên tầng 2 như mọi nút video khác.
            OnAdsBtnClicked: function () {
                if (busy) return;
                if (!B.adReady()) {
                    B.dialog(host, { text: 'Wait a second to load ads.', ok: 'OK', layer: layer + 1 });
                    return;
                }
                var cover = B.blackCover(host, MHLayout.layerZ(host, layer + 1) - 1);
                B.rewarded(function (ok, shown) {
                    if (!shown) return;
                    if (!ok || p.closed) { cover.close(); return; }
                    cover.hold();
                    T.initShield = true;
                    go();
                }, true);
            }
        });
        p.onBack = function () { if (!busy) p.close(); };
        return p;
    }

    return { open: open, ISLAND_H: ISLAND_H };
})();
