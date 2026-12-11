// FILE: src/jsGames/AtticStash/ASPopups.js
/**
 * Popup của Attic Stash (ASUi.Pop: khung popup_panel + ruy băng + nút xanh / cam Codex 20/11, huy hiệu video = rewarded):
 *   win(owner, level, reward, onNext)   LEVEL n CLEAR!: hộp đóng của màn bung lần lượt, xu đếm lên; CLAIM x3 (rewarded, R3:
 *                                       Search It x3) hoặc NEXT (thưởng gốc) -> xu bay về ví -> onNext(hệ số)
 *   lose(owner, canRevive, onRevive, onRetry, onHome)   OUT OF SPACE!: +2 SLOTS (rewarded, 1 lần mỗi lượt chơi) / TRY AGAIN
 *   leave(owner, onLeave)               LEAVE LEVEL? (nút back trong màn)
 *   booster(owner, kind, gift, onDone)  NEW BOOSTER! (mở ở màn 2 / 3 / 4, tặng sẵn lượt)
 * Chữ trên thẻ kem: teal đậm không viền (luật studio: cấm chữ nâu đen trên nền kem); chữ trên nền màu: trắng viền tối.
 * owner = ASBoard / ASLobby: {stage, HH, pops, coinTarget(), addCoinsFx(n)}.
 */
var ASPopups = (function () {
    var TEAL = [14, 92, 104];

    function sub(p, str, y, size) {
        return p.text(str, size || 40, 0, y, { shadow: false, color: TEAL });
    }

    /** Hộp đóng (box_closed + icon món) — dùng ở popup thắng. */
    function closedBox(kindName, w) {
        var b = ASArt.ui('box_closed', w), cs = b.getContentSize();
        var ic = ASArt.item(kindName, cs.width * 0.36);
        ic.setPosition(cs.width * 0.5, cs.height * 0.36);
        b.addChild(ic, 1);
        return b;
    }

    function win(owner, level, reward, kinds, onNext) {
        var p = new ASUi.Pop(owner, 860, 860, { closable: false });
        var done = false;
        p.title(ASText.fmt(ASText.T.winTitle, level));
        ASFx.dropIn(p.rib, 0.12, 120);
        // hộp đã đóng của màn bung lần lượt (tối đa 5, lấy loại đầu)
        var nb = Math.min(5, kinds.length), gap = 150, i;
        for (i = 0; i < nb; i++) {
            var bx = closedBox(kinds[i], 128);
            bx.setPosition((i - (nb - 1) * 0.5) * gap, 250);
            p.box.addChild(bx, 5);
            ASFx.popIn(bx, 0.25 + i * 0.09, 0.3, bx._sx);
            ASFx.bob(bx, 6, 1.6 + i * 0.13, 0);
        }
        // thưởng: đống xu (fx_coins) + số đếm lên
        var coin = ASArt.fx('fx_coins', 150);
        coin.setPosition(-105, 92);
        p.box.addChild(coin, 6);
        ASFx.popIn(coin, 0.55, 0.3, coin._sx);
        ASFx.bob(coin, 5, 1.3, 0);
        var amt = p.text('+0', 84, 50, 92, { edge: ASArt.BROWN, ax: 0 });
        amt.setPosition(-15, 92);
        ASFx.countUp(amt, 0, reward, 0.5, function (n) { return '+' + ASText.num(n); }, 0.6);
        var bX3 = p.button('primary', 560, 0, -110, ASText.T.claim + ' ' + ASText.T.x3, function () {
            if (done) return;
            ASAds.rewarded('win_x3', function (got) {           // không có quảng cáo -> gọi lại ngay với false
                if (!got) { ASFx.toast(owner, owner.stage, ASText.T.noVideo, 540, owner.HH * 0.5 - 360, ASUi.Z + 300); return; }
                finish(3);
            });
        }, { icon: 'coin', iconW: 60, badge: 'AD', size: 52, h: 150 });
        var bNext = p.button('secondary', 380, 0, -290, ASText.T.next, function () { finish(1); }, { size: 50, h: 124 });
        ASFx.popIn(bX3.node, 0.75, 0.4, bX3.node._sx);
        ASFx.popIn(bNext.node, 0.85, 0.4, bNext.node._sx);
        bX3.node.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () { ASFx.breathe(bX3.node, 0.05, 1.1); })));

        function finish(mult) {
            if (done) return;
            done = true;
            var got = reward * mult, from = p.btnPos(mult > 1 ? bX3 : bNext), to = owner.coinTarget();
            amt.setText('+' + ASText.num(got));
            ASFx.squash(amt);
            ASSound.play('coin');
            ASFx.coins(owner.stage, from.x, from.y + 120, to.x, to.y, Math.min(12, 4 + mult * 2), null, ASUi.Z + 200);
            owner.addCoinsFx(got, 0.75);
            p.layer.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(function () { p.closeFx(function () { onNext(mult); }); })));
        }
        p.onBack = function () { finish(1); };
        p.open();
        p.btnX3 = bX3; p.btnNext = bNext;
        return p;
    }

    function lose(owner, canRevive, onRevive, onRetry, onHome) {
        var p = new ASUi.Pop(owner, 860, 820, { closable: false });
        var busy = false;
        p.title(ASText.T.loseTitle);
        sub(p, ASText.T.loseSub, 250, 44);
        var ic = p.art('btn_slots', 190, 0, 118, 5);
        ASFx.popIn(ic, 0.2, 0.3, ic._sx);
        ASFx.bob(ic, 8, 1.4, 0);
        var plus = p.art('badge_plus', 76, 76, 188, 6);
        ASFx.popIn(plus, 0.35, 0.3, plus._sx);
        var bRev = null;
        if (canRevive) {
            sub(p, ASText.T.reviveSub, -8, 36);
            bRev = p.button('primary', 540, 0, -125, ASText.T.revive, function () {
                if (busy) return;
                busy = true;
                ASAds.rewarded('revive', function (got) {
                    busy = false;
                    if (!got) { ASFx.toast(owner, owner.stage, ASText.T.noVideo, 540, owner.HH * 0.5 - 330, ASUi.Z + 300); return; }
                    p.closeFx(onRevive);
                });
            }, { badge: 'AD', size: 54, h: 150 });
            ASFx.popIn(bRev.node, 0.45, 0.4, bRev.node._sx);
            bRev.node.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { ASFx.breathe(bRev.node, 0.05, 1.1); })));
        }
        var bRetry = p.button(canRevive ? 'secondary' : 'primary', canRevive ? 420 : 520, 0, canRevive ? -290 : -150, ASText.T.retry, function () {
            if (busy) return;
            p.closeFx(onRetry);
        }, { size: 48, h: canRevive ? 124 : 146 });
        ASFx.popIn(bRetry.node, 0.55, 0.4, bRetry.node._sx);
        p.onBack = function () { if (!busy) p.closeFx(onHome); };
        p.open();
        p.btnRevive = bRev; p.btnRetry = bRetry;
        return p;
    }

    function leave(owner, onLeave) {
        var p = new ASUi.Pop(owner, 820, 600);
        p.title(ASText.T.leaveTitle);
        sub(p, ASText.T.leaveSub, 140, 38);
        var bStay = p.button('primary', 520, 0, 0, ASText.T.stay, function () { p.closeFx(); }, { size: 50, h: 146 });
        var bLeave = p.button('secondary', 380, 0, -170, ASText.T.leave, function () { p.closeFx(onLeave); }, { size: 46, h: 124 });
        p.closeBtn();
        ASFx.popIn(bStay.node, 0.2, 0.4, bStay.node._sx);
        ASFx.popIn(bLeave.node, 0.28, 0.4, bLeave.node._sx);
        p.open();
        p.btnStay = bStay; p.btnLeave = bLeave;
        return p;
    }

    var BOOST_IMG = { hint: 'btn_hint', undo: 'btn_undo', slots: 'btn_slots' };
    var BOOST_NAME = { hint: 'bHint', undo: 'bUndo', slots: 'bSlots' };

    function booster(owner, kind, gift, onDone) {
        var p = new ASUi.Pop(owner, 820, 760, { onClose: onDone });
        p.title(ASText.T.newBoost);
        var b = p.art(BOOST_IMG[kind], 230, 0, 140, 5);
        ASFx.popIn(b, 0.2, 0.2, b._sx);
        ASFx.bob(b, 8, 1.5, 0);
        var bd = p.art('badge_red', 90, 85, 225, 6);
        ASFx.popIn(bd, 0.45, 0.2, bd._sx);
        var bl = p.text('x' + gift, 40, 85, 228);
        ASFx.popIn(bl, 0.45, 0.2, 1);
        p.text(ASText.T[BOOST_NAME[kind]], 60, 0, -20, { edge: ASArt.BROWN, color: [255, 214, 92] });
        sub(p, ASText.T[BOOST_NAME[kind] + 'Sub'], -90, 38);
        var ok = p.button('primary', 420, 0, -230, ASText.T.gotIt, function () { p.closeFx(); }, { size: 52, h: 146 });
        ASFx.popIn(ok.node, 0.5, 0.4, ok.node._sx);
        p.closeBtn();
        p.open();
        p.btnOk = ok;
        return p;
    }

    return { win: win, lose: lose, leave: leave, booster: booster, closedBox: closedBox, BOOST_IMG: BOOST_IMG };
})();
