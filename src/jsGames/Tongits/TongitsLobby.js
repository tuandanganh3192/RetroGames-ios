/**
 * Tongits - TongitsLobby.js - sanh.
 *
 * Bang KHAI BAO, khong dung hinh. Toan bo khung sanh (anh doi thu, bang STATS,
 * bang SETUP, cua hang, diem danh, nut PLAY / RESUME) nam trong
 * CardKit/CardLobby.js va dung chung cho ca nhom game bai. O day chi tra ve mot
 * object mo ta "sanh nay khac sau kia cho nao".
 *
 * Hai thu rieng cua Tongits so voi Tonk/Spades:
 *
 *   1. MUC CUOC. Tongits an thua theo boi so cuoc (3x khi di het bai, x2 khi
 *      chay), nen cuoc la thu doi truoc khi vao ban chu khong phai trong van.
 *      Luu trong ho so de lan sau mo lai dung muc cu.
 *   2. VAN DO. 07 §3 bat buoc luu van dang choi - nen sanh phai co RESUME, va
 *      `newGame` phai xoa ban luu cu truoc khi chia bai moi.
 */

/**
 * 03/11 (reskin FIESTA GRANDE): hinh sanh + popup sanh do `TongitsFiesta.lobby` (TongitsFiestaLobby.js) ghi de - tron
 * vao bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var TongitsLobby = TgLobby.extend((function (o) {
    var mix = (typeof TongitsFiesta !== 'undefined' && TongitsFiesta.lobby) ? TongitsFiesta.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({
    setup: function () {
        var self = this;

        // 18/09 (anh chot): do kho do may tu chon theo phong do, khong bay ra.
        var STK = TongitsDefs.STAKE_CHOICES;
        var STK_LABEL = [];
        for (var i = 0; i < STK.length; i++) STK_LABEL.push('' + STK[i]);

        return {
            game: 'tongits',
            rulesPages: function () { return TongitsTable.RULES_PAGES; },
            title: 'TONGITS',
            titleImg: 'title_tongits',
            titleSlot: 'slot_ribbon_purple',
            font: TongitsDefs.FONT,
            theme: {
                panel:  TongitsDefs.C.panel,
                border: TongitsDefs.C.panelEdge,
                title:  TongitsDefs.C.gold,
                sub:    TongitsDefs.C.ink2
            },

            // "3 PLAYERS" phai in ra: nguoi quen Tonk/Gin hay tuong ban nao cung
            // bon ghe, ma so ghe o Tongits doi ca cach tinh noc lan cach tra tien.
            chips: function () {
                return ['3 PLAYERS', TongitsDefs.MATCH_HANDS + ' HANDS'];
            },

            rows: function () {
                var s = CardProfile.stats('tongits');
                var played = s.played | 0, won = s.won | 0;
                return [
                    ['Played',     played],
                    ['Won',        won],
                    ['Win rate',   (played ? Math.round(won * 100 / played) : 0) + '%'],
                    ['Most coins', s.bestScore | 0]
                ];
            },

            stake: {
                label: 'STAKE PER HAND',
                choices: STK_LABEL,
                get: function () { return TongitsLobby.stakeIdx(); },
                set: function (i) { TongitsLobby.setStakeIdx(i); },
                text: function (i) { return 'STAKE ' + TgKit.coins(STK[i]) + ' PER HAND'; }
            },

            // 20/09 (anh chot): SHOP khong ban PEEK nua. Duong mien phi van
            // nguyen - moi tran mot luot qua video (nut PEEK tu deo huy hieu
            // khi het hang), va ho so moi duoc tang 1 luot (03/10, truoc la 3 -
            // CardProfile.PEEK_GIFT). `PRICE_PEEK` giu lai trong Defs cho tai
            // lieu, khong con cho nao doc.
            extra: null,

            // Mot tran sau van, 4-8 phut - dai bang Spades, nen day la game bai
            // thu hai co van do luu lai duoc (07 §3).
            // Dot 12 (14/09): bo CONTINUE - sanh chi co PLAY, roi ban la mat tien trinh.
            newGame:   function () { TongitsTable.clearSave(); },

            play: function (resume) {
                // 02/10 (play test vong 3 #D): vi duoi nguong pha san cua ban dang
                // chon thi KHONG vao ban. Truoc day vao duoc: thua thi vi kep o 0
                // (khong mat gi), thang thi an xu - quay mien phi vo han.
                if (CardProfile.coins() < TongitsLobby.stake()) {
                    self._notEnough(TongitsDefs.STAKE_CHOICES, 1);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame({
                    level:  self.level(),
                    stake:  TongitsLobby.stake(),
                    resume: !!resume
                });
            }
        };
    },

    level: function () { return CardProfile.autoLevel('tongits'); },

    /**
     * Cua hang Fiesta (TongitsFiestaShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Khong co ao thi ban cu.
     */
    openShop: function () {
        var self = this;
        if (typeof TongitsFiesta !== 'undefined' && TongitsFiesta.openShop) {
            return TongitsFiesta.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); if (self._sync) self._sync(); },
                onClose: function () { if (self._sync) self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Fiesta (TongitsFiestaLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (typeof TongitsFiesta !== 'undefined' && TongitsFiesta.openRules) return TongitsFiesta.openRules(this);
        return this._super();
    }
}));

/* ═══ muc cuoc, cat trong ho so ═════════════════════════════════════════ */

/**
 * Muc cuoc nam trong `card_profile.tongits.stakeIdx` chu khong phai mot khoa
 * localStorage rieng: ho so bai da co san co che gop ghi va bu khoa thieu cho
 * ho so doi truoc, them mot khoa rieng la them mot thu co the lech phien ban
 * mot minh.
 */
TongitsLobby.stakeIdx = function () {
    var p = CardProfile.data();
    if (!p.tongits) p.tongits = {};
    // Ho so chua tung dat muc cuoc thi lay STAKE_DEFAULT, KHONG lay o dau tien.
    // `p.tongits.stakeIdx | 0` bien undefined thanh 0 - ma 0 la muc thap nhat,
    // nen bo doan nay di la moi nguoi choi moi deu vao ban 25.
    if (p.tongits.stakeIdx === undefined || p.tongits.stakeIdx === null) {
        var d = TongitsDefs.STAKE_CHOICES.indexOf(TongitsDefs.STAKE_DEFAULT);
        return (d < 0) ? 0 : d;
    }
    var i = p.tongits.stakeIdx | 0;
    if (i < 0 || i >= TongitsDefs.STAKE_CHOICES.length) i = 0;
    return i;
};

TongitsLobby.setStakeIdx = function (i) {
    var p = CardProfile.data();
    if (!p.tongits) p.tongits = {};
    p.tongits.stakeIdx = i | 0;
    CardProfile.touch();
};

TongitsLobby.stake = function () {
    return TongitsDefs.STAKE_CHOICES[TongitsLobby.stakeIdx()];
};
