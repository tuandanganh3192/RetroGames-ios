/**
 * Spades — SpadesLobby.js — sảnh.
 *
 * Bảng khai báo; phần dựng hình ở TgKit (TgLobby, vỏ Tongits Go - 14/09), lõi ở CardKit/CardLobby.js.
 *
 * Bản cũ 331 dòng dựng hai panel hai bên và một hàng ba nút độ khó giữa màn.
 * Panel phải là quầy hàng bán đúng MỘT món; nó đã dọn vào CardShop chung (dòng
 * `extra` dưới đây), nên sảnh này không còn gì bày sẵn ngoài sáu món của khung.
 */

/**
 * 04/11 (reskin FAMILY REUNION): hinh sanh + popup sanh do `SpadesReunion.lobby` (SpadesReunionLobby.js) ghi de -
 * tron vao bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var SpadesLobby = TgLobby.extend((function (o) {
    var mix = (typeof SpadesReunion !== 'undefined' && SpadesReunion.lobby) ? SpadesReunion.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;

        // 18/09 (anh chot): do kho do may tu chon theo phong do, khong bay ra.
        return {
            game: 'spades',
            rulesPages: function () { return SpadesTable.RULES_PAGES; },
            title: 'SPADES',
            titleImg: 'title_spades',
            titleSlot: 'slot_plate_blue',
            font: SpadesDefs.FONT,
            theme: {
                panel:  SpadesDefs.C.panel,
                border: SpadesDefs.C.panelEdge,
                title:  SpadesDefs.C.gold,
                sub:    SpadesDefs.C.ink2
            },

            // "TEAM" phải in ra: Spades là game ĐÁNH ĐÔI, và người mới hay tưởng
            // ba máy kia đều là đối thủ rồi chơi ngược lợi ích của đồng đội.
            chips: function () {
                // 09/11 vong 6 (anh: "first to 500 nghe hoi kho hieu"): FIRST TO 500 -> WIN AT 500 PTS
                return ['2 vs 2 TEAMS', 'WIN AT ' + SpadesDefs.MATCH_TARGET + ' PTS'];
            },

            rows: function () {
                var s = CardProfile.stats('spades');
                var played = s.played | 0, won = s.won | 0;
                return [
                    ['Played',     played],
                    ['Won',        won],
                    ['Win rate',   (played ? Math.round(won * 100 / played) : 0) + '%'],
                    ['Best score', s.bestScore | 0]
                ];
            },

            stake: TgKit.prefRow('spades', 'COINS PER POINT', 'unit',
                                 SpadesDefs.UNIT_CHOICES, SpadesDefs.UNIT_DEFAULT, null,
                                 function (i) { return TgKit.coins(SpadesDefs.UNIT_CHOICES[i]) + ' PER POINT'; }),

            // 20/09 (anh chot): SHOP khong ban PEEK nua. Duong mien phi van
            // nguyen - moi tran mot luot qua video (nut PEEK tu deo huy hieu
            // khi het hang), va ho so moi duoc tang 1 luot (03/10, truoc la 3 -
            // CardProfile.PEEK_GIFT). `PRICE_PEEK` giu lai trong Defs cho tai
            // lieu, khong con cho nao doc.
            extra: null,

            // 16/09 (anh chot): BO HAN CONTINUE o 8 game bai ngang - thoat ra
            // la mat van, vao lai luon la van moi. Khong khai canResume/newGame
            // nua nen CardLobby chi con mot nut PLAY (xem L.resume o _layout).
            play: function (resume) {
                if (!resume && CardProfile.coins() < self.unit() * SpadesDefs.BROKE_PTS) {
                    // 02/10 (#B): ban re nhat cung khong vua thi khong bao "ban re hon".
                    self._notEnough(SpadesDefs.UNIT_CHOICES, SpadesDefs.BROKE_PTS);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame(self.level(), resume);
            }
        };
    },

    level: function () { return CardProfile.autoLevel('spades'); },
    unit:  function () { return TgKit.pref('spades', 'unit', SpadesDefs.UNIT_CHOICES, SpadesDefs.UNIT_DEFAULT); },

    /**
     * Cua hang Reunion (SpadesReunionShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Back cung:
     * goc cua hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no truoc.
     */
    openShop: function () {
        var self = this;
        if (typeof SpadesReunion !== 'undefined' && SpadesReunion.openShop) {
            return SpadesReunion.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Reunion (SpadesReunionLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (typeof SpadesReunion !== 'undefined' && SpadesReunion.openRules) return SpadesReunion.openRules(this);
        return this._super();
    }
}));
