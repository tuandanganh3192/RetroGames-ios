/**
 * Tonk — TonkLobby.js — sảnh.
 *
 * Bảng khai báo; phần dựng hình ở CardKit/CardLobby.js, vỏ Tongits Go ở
 * Tonk/TgKit.js (TgLobby) - dùng chung với Tongits và Pusoy.
 *
 * Đây là cái sảnh đã gây ra cả đợt sửa này: bản cũ 540 dòng bày 27 món cùng lúc
 * trên khung ngang 800x500 — ba hàng nút chọn, hai bảng, bốn nhãn nhóm, một nút
 * RULES mở tiếp bảy công tắc nữa. Giờ tất cả nằm sau thẻ SETUP:
 *
 *   SETUP > DIFFICULTY / ANTE PER HAND / PLAYERS / HOUSE RULES
 *                                                 HOUSE RULES > bảy luật
 *
 * 14/09 (anh chốt): BỎ trang HOUSE RULES — bàn chơi luôn dùng TonkDefs.RULES
 * mặc định (hồ sơ cũ còn giữ luật đã đổi thì `prefs()` ép về mặc định). Hàm
 * `toggle()` giữ lại phòng khi cần bật lại.
 */

/**
 * 03/11 (reskin HARLEM NIGHTS): hinh sanh + popup sanh do `TonkHarlem.lobby` (TonkHarlemLobby.js) ghi de - tron
 * vao bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var TonkLobby = TgLobby.extend((function (o) {
    var mix = (typeof TonkHarlem !== 'undefined' && TonkHarlem.lobby) ? TonkHarlem.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;

        // 18/09 (anh chot): do kho do may tu chon theo phong do, khong bay ra;
        // so ghe da ghim cung tu 11/09 nen cung khong dung danh sach `seats` nua.
        var stakes = [];
        for (var i = 0; i < TonkDefs.STAKE_CHOICES.length; i++) {
            stakes.push('' + TonkDefs.STAKE_CHOICES[i]);
        }

        return {
            game: 'tonk',
            rulesPages: function () { return TonkTable.RULES_PAGES; },
            title: 'TONK',
            titleImg: 'title_tonk',
            titleSlot: 'slot_ribbon_red',
            font: TonkDefs.FONT,
            theme: {
                panel:  TonkDefs.C.panel,
                border: TonkDefs.C.panelEdge,
                title:  TonkDefs.C.gold,
                sub:    TonkDefs.C.ink2
            },

            // Viết tắt 'P' chứ không '4 PLAYERS': dòng này dài nhất trong sáu
            // game, mà khe chữ chỉ rộng ~316 điểm (bề ngang chữ xấp xỉ 0,72 x cỡ
            // chữ mỗi ký tự, cỡ 14). "NORMAL - 4 PLAYERS - ANTE 50" là 322, tràn
            // qua mũi tên bên phải.
            chips: function () {
                var p = self.prefs();
                return [p.nPlayers + ' PLAYERS', TonkDefs.MATCH_HANDS + ' HANDS'];
            },

            rows: function () {
                var s = CardProfile.stats('tonk');
                var played = s.played | 0, won = s.won | 0;
                return [
                    ['Matches played', played],
                    ['Won',            won],
                    ['Win rate',       (played ? Math.round(won * 100 / played) : 0) + '%'],
                    ['Most coins',     s.bestScore | 0]
                ];
            },

            stake: {
                label: 'STAKE PER HAND',
                choices: stakes,
                get: function () {
                    var k = TonkDefs.STAKE_CHOICES.indexOf(self.prefs().stake);
                    return k < 0 ? 1 : k;
                },
                set: function (i) {
                    self.prefs().stake = TonkDefs.STAKE_CHOICES[i];
                    CardProfile.touch();
                },
                // 20/09 (anh chot): khong "ante", khong "chips" - ca game chi co
                // STAKE va COIN. Them hai tu dong nghia chi lam nguoi choi phai
                // tu doi chieu xem chung co phai mot thu khong.
                text: function (i) { return 'STAKE ' + TgKit.coins(TonkDefs.STAKE_CHOICES[i]) + ' PER HAND'; }
            },

            // 20/09 (anh chot): SHOP khong ban PEEK nua. Duong mien phi van
            // nguyen - moi tran mot luot qua video (nut PEEK tu deo huy hieu
            // khi het hang), va ho so moi duoc tang 1 luot (03/10, truoc la 3 -
            // CardProfile.PEEK_GIFT). `PRICE_PEEK` giu lai trong Defs cho tai
            // lieu, khong con cho nao doc.
            extra: null,

            play: function () {
                var p = self.prefs();
                // 02/10 (play test vong 3 #D): vi duoi nguong pha san cua ban dang
                // chon thi KHONG vao ban. Truoc day vao duoc: thua thi vi kep o 0
                // (khong mat gi), thang thi an xu - quay mien phi vo han.
                if (CardProfile.coins() < (p.stake || TonkDefs.STAKE_DEFAULT)) {
                    self._notEnough(TonkDefs.STAKE_CHOICES, 1);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame({
                    level: self.level(),
                    stake: p.stake,
                    nPlayers: p.nPlayers,
                    rules: p.rules
                });
            }
        };
    },

    level: function () { return CardProfile.autoLevel('tonk'); },

    /** Một hàng công tắc ON/OFF của bảng HOUSE RULES. */
    toggle: function (key, label) {
        var self = this;
        return {
            label: label,
            get: function () { return !!self.prefs().rules[key]; },
            set: function (v) { self.prefs().rules[key] = v; self.clamp(); }
        };
    },

    /**
     * Nhánh cấu hình trong hồ sơ, tự vá đủ khoá còn thiếu.
     *
     * Chép từng khoá của TonkDefs.RULES chứ không gán cả object: hồ sơ cũ lưu từ
     * bản trước có thể thiếu luật mới thêm, mà `rules.mustUseDiscard` là
     * undefined thì bàn chơi đọc ra "tắt" — một luật im lặng đổi trạng thái sau
     * một lần cập nhật CDN.
     */
    prefs: function () {
        var d = CardProfile.data();
        if (!d.tonk) d.tonk = {};
        var p = d.tonk;

        if (TonkDefs.STAKE_CHOICES.indexOf(p.stake) < 0) p.stake = TonkDefs.STAKE_DEFAULT;
        if (!(p.nPlayers >= TonkDefs.PLAYERS_MIN && p.nPlayers <= TonkDefs.PLAYERS_MAX)) {
            p.nPlayers = TonkDefs.PLAYERS_DEFAULT;
        }
        // Mac dinh doi 4 -> 3 nguoi (11/09): ho so cu da luu 4 thi dua ve 3 MOT
        // lan, sau do nguoi choi chon gi giu nay (co p.v3).
        // 11/09: luon 3 nguoi, khong con lua chon.
        p.nPlayers = TonkDefs.PLAYERS_DEFAULT;
        // 14/09: khong con trang HOUSE RULES - luon luat mac dinh.
        p.rules = {};
        for (var k in TonkDefs.RULES) p.rules[k] = TonkDefs.RULES[k];
        // Sảnh không được phép bật luật này: GinMeld.js dùng chung với Gin Rummy
        // và Gin không có sảnh Q-K-A, nên bật ở đây là hai game đọc bộ bài theo
        // hai luật khác nhau.
        if (TonkDefs.ACE_HIGH_LOCKED) p.rules.aceHighRun = false;

        return p;
    },

    clamp: function () {
        var d = CardProfile.data();
        var p = d.tonk;
        if (p && p.rules && p.nPlayers > 3 && p.rules.deal !== 5) p.rules.deal = 5;
        CardProfile.touch();
    },

    /**
     * Cua hang Harlem (TonkHarlemShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Back cung:
     * goc cua hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no truoc.
     */
    openShop: function () {
        var self = this;
        if (TonkHarlem.openShop) {
            return TonkHarlem.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Harlem (TonkHarlemLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (TonkHarlem.openRules) return TonkHarlem.openRules(this);
        return this._super();
    }
}));
