/**
 * Gin Rummy — GinLobby.js — sảnh.
 *
 * Chỉ còn một bảng khai báo. Toàn bộ phần dựng hình — nền nỉ, thanh trên, quạt
 * bài, thẻ tóm tắt, nút PLAY, ba cửa DAILY/SHOP/STATS, listener chạm và phím
 * back — nằm ở CardKit/CardLobby.js, dùng chung với năm sảnh còn lại.
 *
 * Bản cũ dài 344 dòng và tự dựng lấy tất cả những thứ trên; năm sảnh kia cũng
 * thế, và đó là lý do cùng một nút PLAY có năm cỡ khác nhau, cùng một dòng báo
 * nằm ở bốn độ cao khác nhau, cùng một bảng STATS có bốn cách kẻ khung. Xem đầu
 * CardLobby.js để biết bố cục và các trường của `setup()`.
 */

/**
 * 02/11 (reskin VEGAS): hinh sanh + popup sanh do `GinVegas.lobby` (GinVegasLobby.js) ghi de - tron vao
 * bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var GinLobby = TgLobby.extend((function (o) {
    var mix = (typeof GinVegas !== 'undefined' && GinVegas.lobby) ? GinVegas.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;

        // 18/09 (anh chot): ba cap bot KHONG con bay ra cho nguoi choi chon -
        // `level()` doc thang muc may tu chon theo phong do (CardProfile.autoLevel).
        return {
            game: 'gin',
            rulesPages: function () { return GinTable.RULES_PAGES; },
            title: 'GIN RUMMY',
            titleImg: 'title_gin',
            titleSlot: 'slot_plate_green',
            font: GinDefs.FONT,
            theme: {
                panel:  GinDefs.C.panel,
                border: GinDefs.C.panelEdge,
                title:  GinDefs.C.gold,
                sub:    GinDefs.C.ink2
            },

            // Hai mẩu: cấp bot đang chọn, và mốc kết thúc. Mốc 100 điểm không
            // đổi được nhưng vẫn phải in ra — nó là câu trả lời cho "bao giờ thì
            // xong", thứ người chơi mới không đoán được.
            chips: function () {
                return ['2 PLAYERS', 'FIRST TO 100 PTS'];
            },

            rows: function () {
                var s = CardProfile.stats('gin');
                var played = s.played | 0, won = s.won | 0;
                return [
                    ['Played',     played],
                    ['Won',        won],
                    ['Win rate',   (played ? Math.round(won * 100 / played) : 0) + '%'],
                    ['Best score', s.bestScore | 0]
                ];
            },

            stake: TgKit.prefRow('gin', 'COINS PER POINT', 'unit',
                                 GinDefs.UNIT_CHOICES, GinDefs.UNIT_DEFAULT, null,
                                 function (i) { return TgKit.coins(GinDefs.UNIT_CHOICES[i]) + ' PER POINT'; }),

            // Gin Rummy KHÔNG có undo — lá đã bỏ xuống bãi là thông tin công
            // khai, "hoàn tác" nó nghĩa là xoá trí nhớ của đối thủ, tức gian lận
            // chứ không phải trợ giúp. Nên quầy chỉ có đúng một món.
            // 20/09 (anh chot): SHOP khong ban PEEK nua. Duong mien phi van
            // nguyen - moi tran mot luot qua video (nut PEEK tu deo huy hieu
            // khi het hang), va ho so moi duoc tang 1 luot (03/10, truoc la 3 -
            // CardProfile.PEEK_GIFT). `PRICE_PEEK` giu lai trong Defs cho tai
            // lieu, khong con cho nao doc.
            extra: null,

            play: function () {
                if (CardProfile.coins() < self.unit() * GinDefs.BROKE_PTS) {
                    // 02/10 (#B): ban re nhat cung khong vua thi khong bao "ban re hon".
                    self._notEnough(GinDefs.UNIT_CHOICES, GinDefs.BROKE_PTS);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame(self.level());
            }
        };
    },

    level: function () { return CardProfile.autoLevel('gin'); },
    unit:  function () { return TgKit.pref('gin', 'unit', GinDefs.UNIT_CHOICES, GinDefs.UNIT_DEFAULT); },

    /**
     * Cua hang Vegas (GinVegasShop.js) - cua SHOP, dau + cua vi va moi cho goi openShop. Back cung:
     * goc cua hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no
     * truoc (hop BUY nam tren thi dong hop truoc).
     */
    openShop: function () {
        var self = this;
        if (GinVegas.openShop) {
            return GinVegas.openShop(this, {
                onChange: function () { self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Vegas (GinVegasLobby.js) - dung chung voi ban choi (GinTable._tgRules). */
    _openRules: function () {
        if (this._busy) return;
        if (GinVegas.openRules) return GinVegas.openRules(this);
        return this._super();
    }
}));
