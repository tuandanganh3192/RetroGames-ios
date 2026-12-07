/**
 * Pusoy Dos - PusoyDosDefs.js - hang so.
 *
 * Pusoy Dos (Big Two kieu Philippines): 4 nguoi, 13 la moi nguoi, ai het bai
 * truoc thang. Danh MOT la / DOI / BA / NAM LA (sanh, thung, cu lu, tu quy,
 * thung pha sanh); nguoi sau phai danh CUNG CO va CAO HON, hoac bo luot.
 * Thu tu quan: 3 thap nhat ... A, 2 CAO NHAT. Thu tu chat: ♣ < ♠ < ♥ < ♦.
 *
 * Kinh te (dot 12): moi la con lai trong tay nguoi thua = 1 don vi; 10-12 la
 * x2, 13 la x3. 1 don vi = UNIT coin. Mot TRAN = HANDS_PER_MATCH van.
 *
 * File nay + PusoyDosState + PusoyDosBot chay duoc duoi node (tools/pusoydos-sim.js)
 * nen KHONG duoc dung `cc`.
 */

var PusoyDosDefs = {
    FONT: 'res/fonts/font_helve.ttf',

    RULES: {
        players: 4,             // 3 hoac 4
        unitCoin: 10,           // 1 la con lai = bao nhieu coin
        doubleAt: 10,           // con >= 10 la: tra gap doi
        tripleAt: 13            // con 13 la (chua danh la nao): gap ba
    },
    UNIT_CHOICES: [5, 10, 20],
    HANDS_PER_MATCH: 4,

    // Chat: ♣0 < ♠1 < ♥2 < ♦3 (theo id chat cua CardDefs: 0♣ 1♦ 2♥ 3♠).
    SUIT_RANK: [0, 3, 2, 1],

    // Hang cua bo 5 la (cao dan).
    FIVE: { STRAIGHT: 0, FLUSH: 1, FULL: 2, QUADS: 3, SFLUSH: 4 },
    FIVE_NAME: ['STRAIGHT', 'FLUSH', 'FULL HOUSE', 'FOUR OF A KIND', 'STRAIGHT FLUSH'],
    KIND_NAME: { single: 'SINGLE', pair: 'PAIR', triple: 'TRIPLE', five: 'FIVE' },

    // Thoi gian.
    USER_SEC: 15,
    BOT_MIN: 1.2,      // 15/09 (anh chot): bot nghi lau hon (0,7-1,8 -> 1,2-2,4), nhip van doc kip
    BOT_MAX: 2.4,

    C: {
        ink:      [236, 240, 236],
        ink2:     [156, 186, 168],
        gold:     [255, 214,   0],
        win:      [130, 235, 160],
        lose:     [235, 120, 120],
        panel:    [ 16,  30,  24, 246],
        panelEdge:[ 92, 140, 110, 200]
    },

    /** Gia tri quan trong Pusoy Dos: 3 = 0 ... K = 10, A = 11, 2 = 12. */
    val: function (c) { return ((c % 13) + 11) % 13; },
    /** Trong so mot la: quan * 4 + chat. So sanh hai la don bang so nay. */
    weight: function (c) { return PusoyDosDefs.val(c) * 4 + PusoyDosDefs.SUIT_RANK[(c / 13) | 0]; },
    RANK_CH: ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'],
    // 3♣ = id chat 0 * 13 + bac 2.
    LOWEST: 2,
    BANNER: false,
    RIG_MAX: 13
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyDosDefs: PusoyDosDefs };
}
