/**
 * Hearts — HeartsLobby.js — sảnh.
 *
 * Bảng khai báo; phần dựng hình ở TgKit (TgLobby, vỏ Tongits Go - 14/09), lõi ở CardKit/CardLobby.js.
 *
 * Bản cũ 434 dòng — dài nhất trong ba sảnh ăn bài — vì nó có thêm hàng chọn mốc
 * kết thúc và một dòng phụ tự tính lại độ dài trận theo mốc ấy. Mốc giờ nằm
 * trong bảng SETUP, còn số phút ước lượng đi kèm ngay đó dưới dạng ghi chú:
 * "đánh tới 100 điểm" là con số vô nghĩa với người chưa chơi Hearts bao giờ,
 * "khoảng 16-20 phút" thì không.
 */

/**
 * 04/11 (reskin GRAND OCEAN LINER): hinh sanh + popup sanh do `HeartsLiner.lobby` (HeartsLinerLobby.js) ghi de -
 * tron vao bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var HeartsLobby = TgLobby.extend((function (o) {
    var mix = (typeof HeartsLiner !== 'undefined' && HeartsLiner.lobby) ? HeartsLiner.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;

        // 18/09 (anh chot): do kho do may tu chon; moc ket thuc tran giu o
        // mac dinh (bang SETUP da bo) - xem `HeartsTable.getTarget`.

        return {
            game: 'hearts',
            rulesPages: function () { return HeartsTable.RULES_PAGES; },
            title: 'HEARTS',
            titleImg: 'title_hearts',
            titleSlot: 'slot_tab_orange',
            font: HeartsDefs.FONT,
            theme: {
                panel:  HeartsDefs.C.panel,
                border: HeartsDefs.C.panelEdge,
                title:  HeartsDefs.C.gold,
                sub:    HeartsDefs.C.ink2
            },

            // "LOW WINS" đứng trước cả độ khó: Hearts là game duy nhất trong sáu
            // game mà điểm THẤP mới thắng, và đó là thứ hay bị hiểu ngược nhất.
            chips: function () {
                // Ngan thoi: hang tren cua the con phai chua nhan "5 COINS PER
                // POINT" ben trai, dai hon la hai chu de nhau (anh soi 18/09 lan 3).
                return ['4 PLAYERS', 'LOWEST WINS', 'TO ' + self.target()];
            },

            rows: function () {
                var s = CardProfile.stats('hearts');
                var played = s.played | 0, won = s.won | 0;
                return [
                    ['Played',   played],
                    ['Won',      won],
                    ['Win rate', (played ? Math.round(won * 100 / played) : 0) + '%'],
                    // "Lowest" chứ không "Best score", và gạch ngang khi chưa
                    // chơi ván nào: số 0 ở game tính điểm ngược đọc ra thành ván
                    // hoàn hảo, tức là khoe một thành tích không có.
                    ['Lowest',   played ? (s.bestScore | 0) : '-']
                ];
            },

            stake: TgKit.prefRow('hearts', 'COINS PER POINT', 'unit',
                                 HeartsDefs.UNIT_CHOICES, HeartsDefs.UNIT_DEFAULT, null,
                                 function (i) { return TgKit.coins(HeartsDefs.UNIT_CHOICES[i]) + ' PER POINT'; }),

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
                if (!resume && CardProfile.coins() < self.unit() * HeartsDefs.BROKE_PTS) {
                    // 02/10 (#B): ban re nhat cung khong vua thi khong bao "ban re hon".
                    self._notEnough(HeartsDefs.UNIT_CHOICES, HeartsDefs.BROKE_PTS);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame(self.level(), resume);
            }
        };
    },

    level:  function () { return CardProfile.autoLevel('hearts'); },
    target: function () { return HeartsTable.getTarget(); },
    unit:   function () { return TgKit.pref('hearts', 'unit', HeartsDefs.UNIT_CHOICES, HeartsDefs.UNIT_DEFAULT); },

    /**
     * Cua hang Liner (HeartsLinerShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Back cung:
     * goc cua hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no truoc.
     */
    openShop: function () {
        var self = this;
        if (typeof HeartsLiner !== 'undefined' && HeartsLiner.openShop) {
            return HeartsLiner.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Liner (HeartsLinerLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (typeof HeartsLiner !== 'undefined' && HeartsLiner.openRules) return HeartsLiner.openRules(this);
        return this._super();
    }
}));
