/**
 * TriPeaks — TriPeaksLobby.js — sảnh.
 *
 * Bảng khai báo; phần dựng hình ở CardKit/CardLobby.js.
 *
 * TriPeaks là sảnh DUY NHẤT có việc thứ tư: mở bảng chọn màn. Nó KHÔNG được
 * thành cửa thứ tư ở hàng dưới — cả đợt sửa này là để cắt số thứ bày sẵn xuống,
 * thêm một cửa là đi ngược. Nó nằm ở nấc `second` ngay dưới PLAY, đúng chỗ mà
 * Spades/Hearts để nút NEW MATCH, và hai thứ ấy loại trừ nhau nên không đụng.
 *
 * Số màn hiện tại in trong nút PLAY (`playSub`) chứ không thành một nhãn riêng:
 * "chơi tiếp màn 37" là MỘT ý, không phải hai.
 */

// 06/11 (reskin JAZZ AGE SKYLINE 1929): theme tron bo ham sanh qua `TriPeaksJazz.lobby` (TriPeaksJazzLobby.js) - ham
// cung ten cua CardLobby bi thay, ham cua chinh file nay bi de thi giu ten `_tj<ten>`. Khong co theme (ban live) -> y nhu cu.
var TriPeaksLobby = CardLobby.extend((function (o) {
    var mix = (typeof TriPeaksJazz !== 'undefined' && TriPeaksJazz.lobby) ? TriPeaksJazz.lobby : {};
    for (var k in mix) { if (o[k] !== undefined) o['_tj' + k] = o[k]; o[k] = mix[k]; }
    return o;
})({

    setup: function () {
        var self = this;
        this._noSetup = true;

        return {
            game: 'tripeaks',
            // 19/09 (solo-econ-sim): 6 luot video sanh moi ngay thay vi 4 -
            // xem CardLobby._adMaxDay.
            adMaxDay: 6,
            // Game xep bai mot minh thi sanh cung chi MOT nguoi.
            // 19/09 (anh gui art moi): nguoi chia bai rieng cua TriPeaks, thay
            // ong vua muon cua Royal Match. Duong dan day du -> anh nam trong
            // thu muc rieng cua game (xem CardAssets.makeNpc).
            npc: 'res/TriPeaks/npc.png',
            title: 'TRIPEAKS',
            font: TriPeaksDefs.FONT,
            theme: {
                panel:  [16,  52,  38, 255],
                border: [92, 176, 118, 235],
                title:  [255, 214,  0],
                sub:    [178, 206, 186],
                // 20/09: nut YES cua hop "LEAVE GAME?" lay mau tim cua game,
                // dung cap mau `TriPeaksBoard._yesCol` dung o hop trong ban -
                // bam back o sanh hay trong van deu phai ra MOT cai hop.
                yes:     [ 96,  74, 186, 240],
                yesEdge: [168, 148, 255, 220]
            },

            chips: function () {
                // Khong in lai so man: nut PLAY da mang "LEVEL n" roi
                // (`playSub`), in hai lan tren mot man hinh la thua.
                return [self.stars() + '/' + (TriPeaksLevels.COUNT * 3) + ' STARS',
                        'BEST ' + (CardProfile.stats('tripeaks').bestScore | 0)];
            },

            playSub: function () { return 'LEVEL ' + self.level(); },

            second: {
                label: 'LEVELS',
                cb: function () { self.scene.showMap(); }
            },

            rows: function () {
                var s = CardProfile.stats('tripeaks');
                return [
                    ['Level',      self.level()],
                    ['Stars',      self.stars() + ' / ' + (TriPeaksLevels.COUNT * 3)],
                    ['Best score', s.bestScore | 0],
                    ['Levels',     TriPeaksLevels.COUNT + '  (v' + TriPeaksLevels.VERSION + ')']
                ];
            },

// 19/09: AUTO da bo khoi ban choi (anh chot), nen cai duy nhat tung chinh
            // duoc - "AUTO PLAY STRENGTH" - khong con y nghia gi. Sanh khong con
            // gi de cai dat: `_noSetup` tat luon the SETUP thay vi de no mo ra
            // mot bang trong.
            //
                        // 18/09 (anh chot): khung doc khong ban nen ban - xem CardShop.open.
            // Rieng TriPeaks con co theme co dinh NIGHTFALL (CardSkins.FIXED_FELT).
            // 06/11 (reskin JAZZ AGE, anh "lam theo de xuat"): bo `noFelt` - shop ban lai 5 ban (tab TABLES,
            // TriPeaksJazzShop.js), nen trong van doi theo ban da chon (TriPeaksJazz.install).

            play: function () { self.scene.startLevel(self.level()); }
        };
    },

    level: function () {
        var s = CardProfile.stats('tripeaks');
        return Math.max(1, Math.min(TriPeaksDefs.MAX_LEVEL, s.level | 0));
    },

    stars: function () {
        var st = CardProfile.stats('tripeaks').stars || {};
        var n = 0;
        for (var k in st) n += st[k] | 0;
        return n;
    }
}));
