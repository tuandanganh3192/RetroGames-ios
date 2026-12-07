/**
 * Poker (Texas Hold'em) - PokerDefs.js - hang so.
 *
 * Hold'em choi voi bot: moi nguoi 2 la up, 5 la chung lat dan (3 - 1 - 1),
 * bon vong cuoc (preflop / flop / turn / river), bai manh nhat tu 7 la thang
 * pot. Mu (blind) nho / lon, nut dealer xoay moi van, all-in co pot phu.
 *
 * Kinh te (dot 12): stack cua minh = coin vi (toi da BUY_IN moi van), thang
 * thua tung van cong thang vao vi (_tgCoinDelta). Bot mang BUY_IN, tut duoi
 * REBUY_BELOW thi nap lai. Mot TRAN = HANDS_PER_MATCH van.
 *
 * File nay + PokerState + PokerBot chay duoc duoi node (tools/poker-sim.js)
 * nen KHONG duoc dung `cc`.
 */

var PokerDefs = {
    FONT: 'res/fonts/font_helve.ttf',

    RULES: {
        players: 4,          // 2..4
        // 18/09 (econ-sim bo D): mac dinh 10 -> 5. Bot NORMAL rebuy lien tuc
        // con nguoi choi thi khong, nen ban BB 10 lo TB 14 coin/van - voi vi
        // 1500 la chay tui 17 lan/thang; BB 5 chi con mot nua.
        bigBlind: 5,         // mu lon (coin); mu nho = mot nua
        buyIn: 250           // stack mang vao ban moi van = BUY_IN_BB x bigBlind
    },
    BLIND_CHOICES: [5, 10, 20],   // 15/09 (econ-sim): ha mot bac - ban re nhat buy-in 250 cho nguoi sap chay tui
    // 15/09 (econ-sim): 100 BB la ca vi khoi diem nam tren ban moi van - mot
    // van all-in xui la trang tay; 50 BB thi chuoi xau nhat con ~2 buy-in.
    BUY_IN_BB: 50,
    HANDS_PER_MATCH: 6,
    REBUY_BELOW: 10,         // bot con < 10 BB -> nap lai buyIn

    STREET_NAME: ['PREFLOP', 'FLOP', 'TURN', 'RIVER', 'SHOWDOWN'],
    BOARD_AT: [0, 3, 4, 5, 5],   // so la chung lat o moi vong

    // Thoi gian.
    USER_SEC: 15,
    BOT_MIN: 1.5,      // 15/09 (anh chot): den luot bot danh nhanh qua, khong kip doc
    BOT_MAX: 3.0,

    C: {
        ink:      [236, 240, 236],
        ink2:     [156, 186, 168],
        gold:     [255, 214,   0],
        win:      [130, 235, 160],
        lose:     [235, 120, 120],
        panel:    [ 16,  30,  24, 246],
        panelEdge:[ 92, 140, 110, 200]
    },

    RANK_CH: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'],
    SUIT_NAME: ['CLUBS', 'DIAMONDS', 'HEARTS', 'SPADES'],
    BANNER: false,
    RIG_MAX: 2
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PokerDefs: PokerDefs };
}
