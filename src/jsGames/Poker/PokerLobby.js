/**
 * Poker - PokerLobby.js - sanh (bang khai bao, ve o TgLobby/CardLobby).
 *
 *   Sanh chi con PLAY + thanh keo BIG BLIND (18/09).
 *
 * Khong co quay ban do: loi the duy nhat (PEEK) di qua video, mot lan moi tran
 * (dot 12). Sanh chi co PLAY - roi ban la mat tien trinh.
 */

/**
 * 04/11 (reskin CHAMPIONSHIP FINAL TABLE): hinh sanh + popup sanh do `PokerFinal.lobby` (PokerFinalLobby.js) ghi de -
 * tron vao bang khai bao duoi day (ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var PokerLobby = TgLobby.extend((function (o) {
    var mix = (typeof PokerFinal !== 'undefined' && PokerFinal.lobby) ? PokerFinal.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;
        // 18/09 (anh chot): do kho do may tu chon, so ghe ghim cung o 4.
        var blinds = [];
        for (var c = 0; c < PokerDefs.BLIND_CHOICES.length; c++) blinds.push('' + PokerDefs.BLIND_CHOICES[c]);

        return {
            game: 'poker',
            rulesPages: function () { return PokerTable.RULES_PAGES; },
            title: 'POKER',
            titleImg: 'title_poker',
            titleSlot: 'slot_bar_gold',
            font: PokerDefs.FONT,
            theme: {
                panel:  PokerDefs.C.panel,
                border: PokerDefs.C.panelEdge,
                title:  PokerDefs.C.gold,
                sub:    PokerDefs.C.ink2
            },

            chips: function () {
                var p = self.prefs();
                return [p.rules.players + ' PLAYERS', 'BUY-IN ' + p.rules.buyIn];
            },

            rows: function () {
                var s = CardProfile.stats('poker');
                var played = s.played | 0, won = s.won | 0, net = s.net | 0;
                return [
                    ['Hands played', played],
                    ['Pots won',     won],
                    ['Net coins',    (net > 0 ? '+' : '') + net],
                    ['Best pot',     '+' + (s.bestPot | 0)]
                ];
            },

            stake: {
                label: 'BIG BLIND',
                choices: blinds,
                get: function () {
                    var k = PokerDefs.BLIND_CHOICES.indexOf(self.prefs().rules.bigBlind);
                    return k < 0 ? 1 : k;
                },
                set: function (i) {
                    var r = self.prefs().rules;
                    r.bigBlind = PokerDefs.BLIND_CHOICES[i];
                    r.buyIn = r.bigBlind * PokerDefs.BUY_IN_BB;
                    CardProfile.touch();
                },
                text: function (i) { return 'BIG BLIND ' + TgKit.coins(PokerDefs.BLIND_CHOICES[i]); }
            },

            play: function () {
                var p = self.prefs();
                // 02/10 (play test vong 3 #D): vi duoi nguong pha san cua ban dang
                // chon thi KHONG vao ban. Truoc day vao duoc: thua thi vi kep o 0
                // (khong mat gi), thang thi an xu - quay mien phi vo han.
                if (CardProfile.coins() < p.rules.bigBlind * PokerTable.BROKE_BB) {
                    self._notEnough(PokerDefs.BLIND_CHOICES, PokerTable.BROKE_BB);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame({ level: self.level(), rules: p.rules });
            }
        };
    },

    level: function () { return CardProfile.autoLevel('poker'); },

    /** Nhanh cau hinh trong ho so, tu va khoa thieu. */
    prefs: function () {
        var d = CardProfile.data();
        if (!d.poker) d.poker = {};
        var p = d.poker;
        if (!p.rules) p.rules = {};
        for (var k in PokerDefs.RULES) {
            if (p.rules[k] === undefined) p.rules[k] = PokerDefs.RULES[k];
        }
        // 18/09 (anh chot): so nguoi choi GHIM CUNG o mac dinh, khong cho chon.
        p.rules.players = PokerDefs.RULES.players || 4;
        if (PokerDefs.BLIND_CHOICES.indexOf(p.rules.bigBlind) < 0) p.rules.bigBlind = PokerDefs.RULES.bigBlind;
        p.rules.buyIn = p.rules.bigBlind * PokerDefs.BUY_IN_BB;
        return p;
    },

    /**
     * Cua hang FINAL TABLE (PokerFinalShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Back cung: goc cua
     * hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no truoc.
     */
    openShop: function () {
        var self = this;
        if (typeof PokerFinal !== 'undefined' && PokerFinal.openShop) {
            return PokerFinal.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat FINAL TABLE (PokerFinalLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (typeof PokerFinal !== 'undefined' && PokerFinal.openRules) return PokerFinal.openRules(this);
        return this._super();
    }
}));
