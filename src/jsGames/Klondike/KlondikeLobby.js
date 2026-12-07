/**
 * Klondike ("Solitaire") — KlondikeLobby.js — sảnh.
 *
 * Bảng khai báo, phần dựng hình nằm ở CardKit/CardLobby.js. Xem đầu file đó để
 * biết bố cục "một sân khấu, ba cửa" và các trường của `setup()`.
 *
 * Bản cũ dài 441 dòng, và nó là bản DUY NHẤT trong sáu sảnh có ô điểm danh
 * riêng cùng nút WATCH VIDEO riêng. Hai thứ đó giờ là cửa DAILY dùng chung, nên
 * bộ đếm quảng cáo cũng chuyển từ `p.klondike.adDay/adCount` sang gốc hồ sơ
 * (`p.lobbyAdDay/lobbyAdCount`): sáu sảnh mà mỗi sảnh một quota là người chơi
 * nhảy vòng ăn 30 lượt một ngày. Hai khoá cũ trong `p.klondike` cứ để đấy — xoá
 * đi thì bản app chưa kịp cập nhật CDN đọc vào undefined.
 */

// 06/11 (reskin KLONDIKE GOLD RUSH 1898): theme tron bo ham sanh qua `KlondikeGold.lobby` (KlondikeGoldLobby.js) - ham
// cung ten cua CardLobby bi thay, ham cua chinh file nay bi de thi giu ten `_kg<ten>`. Khong co theme (ban live) -> y nhu cu.
var KlondikeLobby = CardLobby.extend((function (o) {
    var mix = (typeof KlondikeGold !== 'undefined' && KlondikeGold.lobby) ? KlondikeGold.lobby : {};
    for (var k in mix) { if (o[k] !== undefined) o['_kg' + k] = o[k]; o[k] = mix[k]; }
    return o;
})({

    setup: function () {
        var self = this;

        // Ba cấp ở đây là ba BỘ HẠT GIỐNG, không phải bot mạnh yếu — Klondike
        // không có đối thủ. Câu ghi chú phải nói đúng thế, kẻo người chơi tưởng
        // máy nhường bài.
        var DIFF = ['easy', 'medium', 'hard'];
        var DIFF_LB = ['EASY', 'NORMAL', 'HARD'];

        return {
            game: 'klondike',
            // 19/09 (anh gui art moi): nguoi chia bai rieng cua Solitaire,
            // thay ong vua muon cua Royal Match. Duong dan day du -> anh nam
            // trong thu muc rieng cua game (xem CardAssets.makeNpc).
            npc: 'res/Klondike/npc.png',
            title: 'SOLITAIRE',
            font: KlondikeDefs.FONT,
            theme: {
                panel:  KlondikeDefs.C.panel,
                border: KlondikeDefs.C.panelEdge,
                title:  KlondikeDefs.C.gold,
                sub:    KlondikeDefs.C.ink2
            },

            chips: function () {
                // 18/09: "DRAW 1" khong noi duoc gi - doi thanh cau ta hanh dong.
                var n3 = self.store().drawCount === 3;
                return [DIFF_LB[self.diffIdx()], n3 ? 'FLIP 3 CARDS' : 'FLIP 1 CARD'];
            },

            rows: function () {
                var s = CardProfile.stats('klondike');
                var played = s.played | 0, won = s.won | 0;
                var best = s.bestTimeMs ? Math.round(s.bestTimeMs / 1000) : 0;
                var out = [
                    ['Played',    played],
                    ['Won',       won],
                    ['Win rate',  (played ? Math.round(won * 100 / played) : 0) + '%'],
                    ['Best time', best ? (Math.floor(best / 60) + 'm' + (best % 60) + 's') : '-']
                ];
                // Chuỗi thắng chỉ in khi có thật: một dòng "Win streak 0" nằm
                // đấy vĩnh viễn là một dòng không bao giờ nói gì.
                if ((s.streak | 0) >= 2) out.push(['Win streak', s.streak | 0]);
                return out;
            },

            opts: function () {
                return [{
                    // 18/09 (anh: "chua hieu draw nghia la gi"): 'DRAW MODE' /
                    // 'DRAW 1' khong noi duoc no lam gi. Nhan moi noi thang
                    // hanh dong: cham noc thi lat MAY la.
                    label: 'CARDS PER DRAW',
                    choices: ['FLIP 1', 'FLIP 3'],
                    get: function () { return self.store().drawCount === 3 ? 1 : 0; },
                    set: function (i) {
                        self.store().drawCount = i ? 3 : 1;
                        CardProfile.touch();
                    },
                    note: function () {
                        return self.store().drawCount === 3
                            ? 'Flips THREE, play the top one'
                            : 'Flips ONE, every card reachable';
                    }
                }, {
                    label: 'DIFFICULTY',
                    choices: DIFF_LB,
                    get: function () { return self.diffIdx(); },
                    set: function (i) {
                        self.store().difficulty = DIFF[i];
                        CardProfile.touch();
                    },
                    note: function () {
                        return 'Picks WHICH DEAL you get, not a bot';
                    }
                }];
            },

            // 18/09 (anh chot): khung doc khong ban nen ban - xem CardShop.open.
            // 06/11 (anh: "Them phan mua skin theme ban choi va mat sau la bai"): bo `noFelt` - shop ban lai 5 ban
            // (KlondikeGoldShop.js; ban CardShop cu cung hien lai tab nen).

            play: function () {
                var d = self.store();
                self.scene.startGame({
                    drawCount: d.drawCount === 3 ? 3 : 1,
                    difficulty: d.difficulty || 'medium',
                    vegas: false
                });
            }
        };
    },

    /**
     * Nhánh cấu hình trong hồ sơ.
     *
     * Đọc lại mỗi lần thay vì giữ một tham chiếu từ lúc dựng: CardProfile có thể
     * nạp lại hồ sơ từ đĩa (di trú dữ liệu cũ, hồ sơ hỏng phải dựng lại), và khi
     * đó cái object sảnh đang ghi vào không còn là thứ được lưu xuống.
     */
    store: function () {
        var p = CardProfile.data();
        if (!p.klondike) p.klondike = {};
        if (p.klondike.drawCount !== 3) p.klondike.drawCount = 1;
        if (!p.klondike.difficulty) p.klondike.difficulty = 'medium';
        return p.klondike;
    },

    diffIdx: function () {
        var d = this.store().difficulty;
        return d === 'easy' ? 0 : (d === 'hard' ? 2 : 1);
    }
}));
