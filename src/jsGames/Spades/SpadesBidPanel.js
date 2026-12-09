/**
 * Spades - SpadesBidPanel.js - bang noi cuoc cua nguoi choi (vo Tongits Go 14/09).
 *
 * Muoi bon o: NIL va 1..13, bay het ra (cuoc la MOT quyet dinh, khong bat bam
 * cong tru). Bang KHONG khuyen cuoc: chi hien so lieu nguoi choi TU DEM DUOC
 * (may la bich, may con At, ca ban da cuoc bao nhieu) - xem docs/GAMES/Spades.md.
 *
 * Nut PEEK PARTNER nam TRONG bang (nen mo cua bang nuot cham, nut ngoai ban
 * khong bao gio an ngon tay - #574). Blind Nil hoi rieng TRUOC khi lat bai
 * (SpadesTable._offerBlindNil).
 */

var SpadesBidPanel = {

    /** Mo bang. `cb(bid)` goi dung mot lan, bid = 0 (Nil) toi 13. */
    open: function (table, cb) {
        // 04/11 (reskin FAMILY REUNION): bang cuoc Reunion (SpadesReunionTable.js, mockup sp_bid) thay bang nay khi ao
        // dang bat - cung giao keo: cb(bid) goi dung mot lan, PEEK PARTNER goi table._onPeek, `table._syncPeekBtn`.
        if (typeof SpadesReunion !== 'undefined' && SpadesReunion.bidPanel && SpadesReunion.on()) {
            return SpadesReunion.bidPanel(table, cb);
        }
        var st = table.state, i;
        var panel = TgKit.panel(table, 560, 250);
        var px = panel.x, py = panel.y, pw = panel.w, ph = panel.h;

        var tt = TonkUi.text('YOUR BID', 26, { color: TgKit.c(TgKit.GOLD) });
        tt.setPosition(px + 120, py + ph - 36);
        panel.node.addChild(tt, 2);

        var hand = st.hands[0], spades = 0, aces = 0;
        for (i = 0; i < hand.length; i++) {
            if (((hand[i] / 13) | 0) === SpadesState.SUIT_TRUMP) spades++;
            if (hand[i] % 13 === 0) aces++;
        }
        TgKit.panelText(panel, 'SPADES ' + spades + '     ACES ' + aces + '     TABLE BID ' + st.bidsSoFar(),
                        14, ph - 70, TgKit.c(TgKit.INK2));

        var bPeek = TgKit.button(table, 'PEEK PARTNER', 190, 38, function () {
            if (table.peekLeft > 0) table._onPeek();
        }, panel.node, { skin: 'blue', icon: 'icon_eye', ad: CardProfile.booster('hint') <= 0, size: 14 });
        bPeek.setPosition(px + pw - 118, py + ph - 36);
        bPeek.setEnabled(table.peekLeft > 0);
        table._syncPeekBtn = function () {
            bPeek.setEnabled(table.peekLeft > 0);
            bPeek.setAd(CardProfile.booster('hint') <= 0);
        };

        var pick = function (bid) {
            table._syncPeekBtn = null;
            panel.node.removeFromParent(true);
            cb(bid);
        };

        var gap = 6, bw = 56, bh = 44, nilW = 100;
        var cx = px + pw / 2;
        var rowA = py + 112, rowB = py + 56;
        var wA = nilW + 6 * bw + 6 * gap;
        var x = cx - wA / 2;

        // NIL to mau nong: canh bac rieng +-100, khong phai "so nho nhat".
        var bNil = TgKit.button(table, 'NIL', nilW, bh, function () { pick(0); }, panel.node, { skin: 'orange', size: 18 });
        bNil.setPosition(x + nilW / 2, rowA);
        x += nilW + gap;
        var mk = function (n, qx, qy) {
            var b = TgKit.button(table, '' + n, bw, bh, function () { pick(n); }, panel.node, { skin: 'blue', size: 18 });
            b.setPosition(qx + bw / 2, qy);
        };
        for (i = 1; i <= 6; i++) { mk(i, x, rowA); x += bw + gap; }
        var wB = 7 * bw + 6 * gap;
        x = cx - wB / 2;
        for (i = 7; i <= 13; i++) { mk(i, x, rowB); x += bw + gap; }
        return panel;
    }
};
