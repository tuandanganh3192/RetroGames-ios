/**
 * Pusoy Dos - PusoyDosLobby.js - sanh (bang khai bao, ve o TgLobby/CardLobby).
 *
 *   Sanh chi con PLAY + thanh keo COIN PER CARD (18/09).
 *
 * Khong co quay ban do: loi the duy nhat (PEEK) di qua video, mot lan moi tran
 * (dot 12). Sanh chi co PLAY - roi ban la mat tien trinh.
 */

/**
 * 03/11 (reskin MANILA SKYLINE NIGHTS): hinh sanh + popup sanh do `PusoyDosSkyline.lobby` (PusoyDosSkylineLobby.js)
 * ghi de - tron vao bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len
 * lop cha).
 */
var PusoyDosLobby = TgLobby.extend((function (o) {
    var mix = (typeof PusoyDosSkyline !== 'undefined' && PusoyDosSkyline.lobby) ? PusoyDosSkyline.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;
        // 18/09 (anh chot): do kho do may tu chon, so ghe ghim cung o 4.
        var coins = [];
        for (var c = 0; c < PusoyDosDefs.UNIT_CHOICES.length; c++) coins.push('' + PusoyDosDefs.UNIT_CHOICES[c]);

        return {
            game: 'pusoydos',
            rulesPages: function () { return PusoyDosTable.rulesPages(self.prefs().rules.unitCoin | 0); },
            title: 'PUSOY DOS',
            titleImg: 'title_pusoydos',
            titleSlot: 'slot_burst_yellow',
            font: PusoyDosDefs.FONT,
            theme: {
                panel:  PusoyDosDefs.C.panel,
                border: PusoyDosDefs.C.panelEdge,
                title:  PusoyDosDefs.C.gold,
                sub:    PusoyDosDefs.C.ink2
            },

            chips: function () {
                var p = self.prefs();
                return [p.rules.players + ' PLAYERS', '13 CARDS EACH'];
            },

            rows: function () {
                var s = CardProfile.stats('pusoydos');
                var played = s.played | 0, won = s.won | 0, net = s.net | 0;
                return [
                    ['Hands played', played],
                    ['Hands won',    won],
                    ['Win rate',     (played ? Math.round(won * 100 / played) : 0) + '%'],
                    ['Net coins',    (net > 0 ? '+' : '') + net]
                ];
            },

            stake: {
                label: 'COIN PER CARD',
                choices: coins,
                get: function () {
                    var k = PusoyDosDefs.UNIT_CHOICES.indexOf(self.prefs().rules.unitCoin);
                    return k < 0 ? 1 : k;
                },
                set: function (i) {
                    self.prefs().rules.unitCoin = PusoyDosDefs.UNIT_CHOICES[i];
                    CardProfile.touch();
                },
                text: function (i) { return TgKit.coins(PusoyDosDefs.UNIT_CHOICES[i]) + ' PER CARD LEFT'; }
            },

            play: function () {
                var p = self.prefs();
                // 02/10 (play test vong 3 #D): vi duoi nguong pha san cua ban dang
                // chon thi KHONG vao ban. Truoc day vao duoc: thua thi vi kep o 0
                // (khong mat gi), thang thi an xu - quay mien phi vo han.
                if (CardProfile.coins() < p.rules.unitCoin * PusoyDosTable.BROKE_CARDS) {
                    self._notEnough(PusoyDosDefs.UNIT_CHOICES, PusoyDosTable.BROKE_CARDS);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame({ level: self.level(), rules: p.rules });
            }
        };
    },

    level: function () { return CardProfile.autoLevel('pusoydos'); },

    /** Nhanh cau hinh trong ho so, tu va khoa thieu (nhu PusoyLobby.prefs). */
    prefs: function () {
        var d = CardProfile.data();
        if (!d.pusoydos) d.pusoydos = {};
        var p = d.pusoydos;
        if (!p.rules) p.rules = {};
        for (var k in PusoyDosDefs.RULES) {
            if (p.rules[k] === undefined) p.rules[k] = PusoyDosDefs.RULES[k];
        }
        // 18/09 (anh chot): so nguoi choi GHIM CUNG o 4, khong cho chon.
        p.rules.players = 4;
        if (PusoyDosDefs.UNIT_CHOICES.indexOf(p.rules.unitCoin) < 0) p.rules.unitCoin = 10;
        return p;
    },

    /**
     * Cua hang Skyline (PusoyDosSkylineShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Back cung:
     * goc cua hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no truoc.
     */
    openShop: function () {
        var self = this;
        if (typeof PusoyDosSkyline !== 'undefined' && PusoyDosSkyline.openShop) {
            return PusoyDosSkyline.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Skyline (PusoyDosSkylineLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (typeof PusoyDosSkyline !== 'undefined' && PusoyDosSkyline.openRules) return PusoyDosSkyline.openRules(this);
        return this._super();
    }
}));
