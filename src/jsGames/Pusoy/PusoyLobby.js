/**
 * Pusoy - PusoyLobby.js - sảnh.
 *
 * BẢNG KHAI BÁO, không có một dòng dựng hình nào. Phần vẽ nằm ở
 * `CardKit/CardLobby.js` và dùng chung với bảy game bài khác.
 *
 *   Sanh chi con PLAY + thanh keo COIN PER UNIT (18/09). Bang HOUSE RULES da
 *   bo cung dot do: ban luon chay dung `PusoyDefs.RULES` + ba gia tri ghim o
 *   `prefs()`.
 *
 * -- KHÔNG CÓ MÓN "XEM BÀI ĐỐI THỦ" TRONG GIAN HÀNG -------------------------
 *
 * Tonk bán PEEK, Gin bán gợi ý. Pusoy KHÔNG có `extra` nào, và đó là quyết định
 * chứ không phải thiếu sót: ở Pusoy nhìn được ba chi của đối thủ là biết cách
 * xếp tối ưu tuyệt đối, tức là thắng chắc (§7 điều cấm 3). Bán nó là bán luôn
 * game. Mọi món tiêu hao nghĩ ra cho Pusoy đều quy về "xem trước", nên tốt nhất
 * là không có quầy nào.
 *
 * -- HAI CÔNG TẮC CỦA §1.7 KHÔNG BÀY RA -------------------------------------
 *
 *   naturalsOn   Rồng / 6 đôi 1 sám / 3 sảnh / 3 thùng - CHƯA CÀI trong
 *                PusoyState. Bày một công tắc không làm gì là tệ hơn không bày.
 *   surrenderOn  Tài liệu khuyên tắt VĨNH VIỄN: nó dạy người chơi bỏ ván thay vì
 *                chơi, và giết luôn nhịp quảng cáo cuối ván.
 *
 * Cả hai bị ghim `false` trong `prefs()` để một hồ sơ cũ (hoặc một lần sửa tay)
 * không bật được chúng lên sau lưng.
 */

/**
 * 03/11 (reskin PHARAOH'S GOLD): hinh sanh + popup sanh do `PusoyPharaoh.lobby` (PusoyPharaohLobby.js) ghi de -
 * tron vao bang khai bao duoi day (cac ham TgLobby/CardLobby cung ten bi thay, `_super` van goi duoc len lop cha).
 */
var PusoyLobby = TgLobby.extend((function (o) {
    var mix = (typeof PusoyPharaoh !== 'undefined' && PusoyPharaoh.lobby) ? PusoyPharaoh.lobby : {};
    for (var k in mix) if (o[k] === undefined) o[k] = mix[k];
    return o;
})({

    setup: function () {
        var self = this;

        // 18/09 (anh chot): do kho do may tu chon, so ghe ghim cung o 4.
        var coins = [];
        for (var c = 0; c < PusoyLobby.UNIT_CHOICES.length; c++) {
            coins.push('' + PusoyLobby.UNIT_CHOICES[c]);
        }

        return {
            game: 'pusoy',
            rulesPages: function () {
                var p = self.prefs();
                return PusoyTable.rulesPages(p.rules.unitCoin | 0, p.rules.scoopBonus | 0);
            },
            title: 'PUSOY',
            titleImg: 'title_pusoy',
            titleSlot: 'slot_ribbon_blue',
            font: PusoyDefs.FONT,
            theme: {
                panel:  PusoyDefs.C.panel,
                border: PusoyDefs.C.panelEdge,
                title:  PusoyDefs.C.gold,
                sub:    PusoyDefs.C.ink2
            },

            // Ba chuỗi NGẮN. Khe chữ của thẻ tóm tắt chỉ rộng ~316 điểm ở cỡ 14
            // (bề ngang chữ xấp xỉ 0,72 x cỡ chữ mỗi ký tự), nên '4P' chứ không
            // '4 PLAYERS' và 'x10' chứ không '10 COIN PER UNIT'.
            chips: function () {
                var p = self.prefs();
                return [p.rules.players + ' PLAYERS', '4 HANDS'];
            },

            // Thống kê Pusoy KHÔNG có "won" - game này không có người thắng ván
            // (§1.5), bốn người so đôi một nên ai cũng vừa ăn vừa trả. Hình dạng
            // { played, netUnits, bestHand, scoops } đã khai sẵn trong
            // CardProfile._blankStats; bày "win rate" ở đây là bịa ra một con số
            // không có trong sổ.
            rows: function () {
                var s = CardProfile.stats('pusoy');
                var played = s.played | 0, nu = s.netUnits | 0;
                return [
                    ['Hands played', played],
                    ['Net units',    (nu > 0 ? '+' : '') + nu],
                    ['Per hand',     played ? (nu / played).toFixed(2) : '0.00'],
                    ['Best hand',    '+' + (s.bestHand | 0)],
                    ['Scoops',       s.scoops | 0]
                ];
            },

            stake: {
                label: 'COIN PER UNIT',
                choices: coins,
                get: function () {
                    var k = PusoyLobby.UNIT_CHOICES.indexOf(self.prefs().rules.unitCoin);
                    return k < 0 ? 1 : k;
                },
                set: function (i) {
                    self.prefs().rules.unitCoin = PusoyLobby.UNIT_CHOICES[i];
                    CardProfile.touch();
                },
                text: function (i) { return TgKit.coins(PusoyLobby.UNIT_CHOICES[i]) + ' PER UNIT WON'; }
            },

            play: function () {
                var p = self.prefs();
                // 02/10 (play test vong 3 #D): vi duoi nguong pha san cua ban dang
                // chon thi KHONG vao ban. Truoc day vao duoc: thua thi vi kep o 0
                // (khong mat gi), thang thi an xu - quay mien phi vo han.
                if (CardProfile.coins() < p.rules.unitCoin * PusoyDefs.BROKE_UNITS) {
                    self._notEnough(PusoyLobby.UNIT_CHOICES, PusoyDefs.BROKE_UNITS);
                    return false;   // 20/09: bao CardLobby ha `_busy` (xem _play)
                }
                self.scene.startGame({
                    level: CardBot.levelName(self.level()),
                    rules: p.rules
                });
            }
        };
    },

    level: function () { return CardProfile.autoLevel('pusoy'); },

    toggle: function (key, label) {
        var self = this;
        return {
            label: label,
            get: function () { return !!self.prefs().rules[key]; },
            set: function (v) { self.prefs().rules[key] = v; CardProfile.touch(); }
        };
    },

    /**
     * Nhánh cấu hình trong hồ sơ, tự vá đủ khoá còn thiếu.
     *
     * Chép TỪNG KHOÁ của `PusoyDefs.RULES` chứ không gán cả object: một hồ sơ lưu
     * từ bản trước có thể thiếu khoá mới thêm, mà `rules.frontAllowsStraight ===
     * undefined` đọc ra "tắt" - một luật im lặng đổi trạng thái sau một lần cập
     * nhật CDN, và người chơi thì thấy game bỗng chấm bài khác đi.
     */
    prefs: function () {
        var d = CardProfile.data();
        if (!d.pusoy) d.pusoy = {};
        var p = d.pusoy;

        if (!p.rules) p.rules = {};
        for (var k in PusoyDefs.RULES) {
            if (p.rules[k] === undefined) p.rules[k] = PusoyDefs.RULES[k];
        }

        // Ghim ba giá trị bất kể hồ sơ ghi gì. Xem khối chú thích đầu file.
        // 18/09 (anh chot): so nguoi choi GHIM CUNG o 4, khong cho chon.
        p.rules.players = 4;
        if (PusoyLobby.SCOOP_CHOICES.indexOf(p.rules.scoopBonus) < 0) p.rules.scoopBonus = 3;
        if (PusoyLobby.UNIT_CHOICES.indexOf(p.rules.unitCoin) < 0) p.rules.unitCoin = 10;
        p.rules.naturalsOn = false;
        p.rules.surrenderOn = false;

        return p;
    },

    /**
     * Cua hang Pharaoh (PusoyPharaohShop.js) - cua SHOP, dau + cua vi va menu ban goi openShop. Back cung:
     * goc cua hang (z Z_POPUP) khai `_onBack` nen CardTable.backTop trong phim back cua CardLobby dong no truoc.
     */
    openShop: function () {
        var self = this;
        if (PusoyPharaoh.openShop) {
            return PusoyPharaoh.openShop(this, {
                onChange: function () { if (self.repaintFelt) self.repaintFelt(); self._sync(); },
                onClose: function () { self._sync(); }
            });
        }
        return this._super();
    },

    /** Bang luat Pharaoh (PusoyPharaohLobby.js) - dung chung voi ban choi. */
    _openRules: function () {
        if (this._busy) return;
        if (PusoyPharaoh.openRules) return PusoyPharaoh.openRules(this);
        return this._super();
    }
}));

// 0 = tắt hẳn luật quét. Biên độ một ván với 3 đối thủ là 3 x (3 + scoopBonus).
PusoyLobby.SCOOP_CHOICES = [0, 2, 3, 5];

// 1 đơn vị = bao nhiêu coin (§7). Mặc định 10 -> một ván biên độ -180..+180.
PusoyLobby.UNIT_CHOICES = [5, 10, 20];
