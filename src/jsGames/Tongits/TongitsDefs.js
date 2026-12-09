/**
 * Tongits - TongitsDefs.js - diem la, cong tac luat, muc cuoc, he so thuong,
 * can gat cua bot, nhip quang cao, bang mau.
 *
 * -- VI SAO FILE NAY KHONG DUOC CHAM `cc` ------------------------------------
 *
 * Giong het ly do da ghi o TonkDefs.js: TongitsState cham diem bang dung may con
 * so o day (STAKE, MATCH_HANDS, TURN_CAP, tongitsMul), nen
 * `tools/tongits-sim.js` require TongitsState la keo theo file nay. Mot dong
 * `cc.color` thoi la node nem ReferenceError ngay luc nap, va cach chua duy nhat
 * luc do la chep so sang tool - tuc la hai bo luat lech nhau, dung thu da phai
 * tra gia o King Match (#420, #424).
 *
 * Nen MAU O DAY LA MANG [r,g,b] hoac [r,g,b,a]. TongitsTable.c() doi sang
 * cc.color ngay luc dung.
 *
 * -- BA CON SO KHONG DUOC PHEP DOI -------------------------------------------
 *
 * 13 / 12 / 15. Nha chia 13 la, hai nguoi kia 12, noc con 15 (52 - 37). Noc 15
 * la cho 3 nguoi nghia la MOI NGUOI CHI DUOC ~5 LUOT (07 §7.8, dong cuoi). Moi
 * can gat "cho toi khi..." trong bang duoi day deu phai do theo con so 5 do; mot
 * ke hoach 8 luot la mot ke hoach khong bao gio chay xong.
 */

var TongitsDefs = {

    /* -- bang cong tac bien the (07 §1.8) --------------------------------- */

    /**
     * Mac dinh cua sau cong tac. Sanh cho nguoi choi doi, roi truyen NGUYEN CUM
     * nay vao TongitsState; TongitsBot doc lai dung cum do qua `view.rules`.
     *
     * Bot choi theo luat khac nguoi la loi te nhat co the co, nen KHONG duoc co
     * ban sao thu hai cua bang nay o bat ky dau.
     */
    RULES: {
        aceHighRun:          false,  // Q-K-A la run hop le. Xem ACE_HIGH_LOCKED
        tongitsMul:          3,      // di het bai an may lan cuoc (nha choi 2x co ton tai)
        sapawBeforeMeld:     true,   // duoc sapaw ngay ca khi chua ha bo nao (§1.4)
        sapawBlocksFight:    true,   // bi de thi mat quyen fight (§1.5)
        burnedDouble:        true,   // chay thi tra gap doi (§1.5)
        tieFavorsChallenged: true,   // hoa fight: nguoi NHAN thang (§1.6)
        bisaklat:            true    // 03/11/2026 (anh chot): tay chia ra da thanh bo HET = thang ngay
    },

    /* 21/09 (anh chot: "gui rules phai dung voi logic hien tai"): he so tra
     * tien theo tung cach ket thuc van. TongitsState VA bang RULES cung doc tu
     * day - doi so o day la ca cach tinh tien lan chu luat doi theo.
     * Tongits (di het bai) dung RULES.tongitsMul; nguoi CHAY (chua ha bo) tra
     * gap doi khi RULES.burnedDouble. */
    PAY: {
        STOCK_OUT: 1,   // het noc: moi nguoi thua tra nguoi thap nhat
        FOLD: 1,        // bo fight
        FIGHT: 3,       // tham gia fight ma thua (caller bi bat, hay taker thua)
        // 03/11/2026 (anh chot "1. Ok" - phuong an 1): BISAKLAT, tay vua chia ra da
        // xep het thanh bo -> thang ngay, MOI doi thu tra 5 x cuoc. Khong nhan doi
        // chay: chua ai kip ha bo nao, "chay" luc nay la vo nghia.
        BISAKLAT: 5
    },

    /**
     * Cong tac `aceHighRun` DANG BI KHOA O false va khong hien trong sanh.
     *
     * Ly do y het TonkDefs.ACE_HIGH_LOCKED: dinh nghia run nam trong
     * GinMeld/CardAI, dung chung cho Gin Rummy, Tonk VA Tongits. Bat A cao cho
     * rieng Tongits nghia la sua tang luat dung chung cua ba game. Khi nao
     * GinMeld duoc doi han sang CardKit thi mo cong tac nay bang mot tham so cua
     * `allMelds`, khong phai bang mot ban sao thu hai cua ham xep bo.
     */
    ACE_HIGH_LOCKED: true,

    /* -- ban va tran (§1.1) ----------------------------------------------- */

    // DUNG 3 nguoi. Khong co bien the 2 hay 4 (§1.1) - nen day la hang so, khong
    // phai muc chon trong sanh.
    PLAYERS: 3,

    BANNER: false,              // dot 12: banner trong ban (bo cuc tu bop)
    RIG_MAX: 13,

    DEAL_DEALER: 13,            // nha chia them mot la, va KHONG boc o luot dau
    DEAL_OTHER:  12,
    STOCK_START: 15,            // 52 - (13 + 12 + 12). Do lai o rule test.

    STAKE_DEFAULT: 50,
    STAKE_CHOICES: [25, 50, 100, 250],


    // 6 van chu khong 10 nhu Tonk: mot van Tongits dai 4-8 phut (§5), 10 van la
    // mot phien gan mot tieng. 6 van x ~5 phut = ~30 phut, dung tam mot tran co
    // luu giua chung.
    MATCH_HANDS: 6,

    /**
     * Tran so LUOT trong mot van, ke ca luot cua bot. KHONG phai luat Tongits,
     * day la chot an toan.
     *
     * Tongits khong the lap vong vo han nhu Tonk (noc chi vi di, khong bao gio
     * day lai, va lay bai thai BAT BUOC keo theo mot bo ha ra), nen tran nay thuc
     * te khong bao gio cham. Nhung mot loi trong `_beginTurn` la game treo cam
     * giua van tren may that, va do la thu khong co cach nao soi duoc tu xa.
     * 120 la xa moi van that: van dai nhat trong 50.000 van do duoc la 21 luot.
     */
    TURN_CAP: 120,

    /* -- can gat cua bot (§7.1 - §7.7) ------------------------------------ */

    /**
     * Epsilon RIENG cua Tongits, khong dung `CardBot.EPS`.
     *
     * CardBot.EPS.NORMAL da bi ha 0.08 -> 0.02 cho rieng Gin Rummy (xem ghi chu
     * dai o CardBot.js), va file do dung chung cho sau game da phat hanh nen
     * KHONG duoc sua. Tai lieu 07 §7.1 lai ghi mot bang epsilon RIENG cho
     * Tongits: 0.25 / 0.08 / 0.0. Nen TongitsBot.pick doc bang nay, con phep
     * chon TOP-3 thi van la phep cua CardBot.pick, chep lai dung ba dong.
     */
    EPS: { EASY: 0.25, NORMAL: 0.08, HARD: 0.0 },

    /* §7.2 - boc */

    // NORMAL/HARD chi lay la bai thai khi bo tao ra xa duoc ngan nay la KHOI TAY
    // (khong dem chinh la lay tu bai). Bo 3 la xa duoc 2 la.
    TAKE_DUMP_MIN: 2,
    // §7.2 dieu kien phu dinh cua HARD: da thoat chay roi thi khong lay bai neu
    // bo ha ra cho doi thu >= ngan nay la tiem nang de sapaw (suy tu `played`).
    SAPAW_RISK_MAX: 3,

    /* §7.3 - ha bo */

    // Nguong NOC de "ha het moi bo dang co". Duoi nguong nay thi giu bo lam gi
    // nua - khong con luot de dung no.
    MELD_STOCK: { EASY: 3, NORMAL: 8, HARD: 8 },
    // Co ha NGAY bo dau tien de thoat chay khong (§7.1 dong "uu tien thoat chay").
    // EASY = 0 chinh la cho lam EASY chay 18-28% theo moc §7.8; bat len 1 thi
    // EASY chay 3% va het la bot de.
    FIRST_MELD_NOW: { EASY: 0, NORMAL: 1, HARD: 1 },
    // Co duoc "ha som chi de ha diem tay xuong muc ho fight duoc" khong. EASY
    // khong hieu y do do (§7.5 EASY chi nhin diem tay), va mo cho EASY thi ty le
    // chay tut ve ~5%.
    MELD_FOR_FIGHT: { EASY: 0, NORMAL: 1, HARD: 1 },
    // Co doi thu con <= ngan nay la tren tay thi xa het, khong giu bo nua.
    OPP_NEAR_OUT: 4,

    /* §7.4 - cham diem sapaw. Dat ten theo dung nam so hang trong tai lieu. */

    SAPAW_DUMP:  1.0,           // 1.0 x diemLa(c) - xa bai, luon tot
    SAPAW_LOCK:  6.0,           // khoa quyen fight cua chu bo (chi HARD)
    SAPAW_BLOCK: 8.0,           // chan nguoi sap Tongits
    SAPAW_KEEP:  2.0,           // tru: la do con can cho mot bo dang do trong tay
    // Nguong de THAT SU di nuoc sapaw. HARD cao hon NORMAL vi §7.4 doi no "giu
    // danh mot la sapaw duoc de khoa fight dung luc".
    SAPAW_MIN: { EASY: 0.5, NORMAL: 2.0, HARD: 3.0 },

    /* §7.5 - uoc luong diem tay doi thu + quyet dinh fight */

    EST_MELD: 3.0,              // - 3.0 x so bo ho da ha
    EST_TAKE: 1.5,              // - 1.5 x so lan ho boc BAI
    EST_HIGH: 2.0,              // + 2.0 x so lan ho bo la diem cao
    EST_HIGH_PTS: 9,            // "la diem cao" = >= ngan nay diem
    // Do rong duong logistic P(diem ho > diem minh). Cang nho bot cang tin vao
    // uoc luong cua chinh no, tuc la ho fight bao hon.
    EST_SPREAD_K: 6.0,

    CALL_EASY_MAX: 10,          // EASY ho khi diem tay <= 10, bat ke ban ra sao
    CALL_NORMAL_MAX: 12,        // NORMAL ho khi <= 12 VA it la nhat ban
    CALL_EV_MIN: 0.15,          // HARD: EV(ho) > 0.15 x stake
    // Chi phi co hoi theo NOC con lai. Tai lieu §7.5 so EV(ho) voi mot hang so,
    // tuc coi "khong ho" = 0. Sai: con noc la con luot de bai dep len. Khong co
    // so hang nay HARD ho fight o 59% so van va thang 60% (moc 42-48%).
    CALL_EV_STOCK: 0.11,

    // §7.5 - BO neu diemTay(minh) > est(nguoi ho) + margin.
    TAKE_MARGIN: { EASY: 0, NORMAL: 1, HARD: 3 },   // 15/09: nhan-thua tra gap ba -> bot bot ham nhan

    /* §7.6 - che do nham Tongits, CHI HARD */

    HUNT_CARDS: 6,              // tay con <= 6 la
    HUNT_SAPAW: 2,              // >= 2 la trong so do sapaw duoc
    HUNT_STOCK: 4,              // noc con >= 4 la

    /* §7.7 - cham diem bo la. Thap la tot. */

    DISC_WAIT:  0.6,            // + 0.6 x so la trong tay dang cho la nay
    DISC_FEEDS: 5.0,            // + 5.0 neu la do sapaw thang duoc vao bo TREN BAN
    DISC_NEAR:  4.0,            // + 4.0 neu co doi thu con <= NEAR_OUT_CARDS la
    DISC_READ:  3.0,            // + 3.0 neu khop thu doi thu dang gom (chi HARD)
    DISC_DEAD:  0.5,            // - 0.5 x so la cung bac da lo

    NEAR_OUT_CARDS: 3,          // "doi thu sap di het" cua §7.7

    /* -- nhip suy nghi (08-BOT-CHUNG luat 4) ------------------------------ */

    // complexity truyen vao CardBot.thinkDelay. KHONG phu thuoc cap do - neu
    // khong, nguoi choi doc duoc do kho qua thoi gian nghi.
    CX_DRAW:    0.25,
    CX_MELD:    0.45,
    CX_SAPAW:   0.55,
    CX_DISCARD: 0.50,
    CX_FIGHT:   1.00,

    /* -- dong ho dem nguoc moi luot --------------------------------------- */

    // Bot: CA LUOT (boc + ha + sapaw + bo la) gon trong ngan nay. Mot luot Tongits
    // co the la NAM nuoc (boc, ha hai bo, sapaw, bo la); tinh rieng tung nuoc thi
    // nguoi choi ngoi cho gan mot phut moi den luot minh.
    BOT_TURN_MIN: 2.4,
    BOT_TURN_MAX: 5.2,

    USER_DRAW_SEC:   12,
    USER_ACTION_SEC: 24,        // rong hon Tonk: pha nay co them sapaw va fight
    FIGHT_BEAT_SEC:  0.8,
    FIGHT_HOLD_SEC:  1.8,       // 15/09 (anh chot): du ba mang hien roi thi giu them nhip nay
    FIGHT_ASK_SEC:   10,        // nguoi choi co 10 s de chon TAKE/FOLD, het gio = FOLD       // §4 - nhip tra loi cua tung bot trong man FIGHT

    CLOCK_WARN_SEC: 3.0,
    CLOCK_BLINK_HZ: 4.0,

    /* -- phan thuong coin ------------------------------------------------- */

    COIN_MATCH_WIN:     120,    // = TgKit.MATCH_REWARD.win (nhi 40), doc tu TgKit (18/09)
    COIN_TONGITS_BONUS: 40,     // thuong them khi thang bang Tongits (an 3x)

    /* -- gia vat pham o sanh ---------------------------------------------- */

    PRICE_PEEK: 150,            // xem tay mot bot trong mot luot

    /* -- quang cao (§5) --------------------------------------------------- */

    // Van Tongits 4-8 phut nen chieu theo VAN, khong theo tran nhu Tonk. San 60
    // giay chan truong hop van ket som lien tiep (ai do Tongits o luot hai).
    AD_EVERY_HANDS:   1,
    AD_HAND_FLOOR_MS: 60000,
    AD_PLACEMENT:     'Tongits',


    /* -- khung man (§4) --------------------------------------------------- */

    // CHI la so tham chieu cua tai lieu. Bo cuc that doc cc.winSize (luat #570) -
    // may that rong 889 chu khong 800.
    W: 800,
    H: 500,

    FONT: 'res/fonts/font_helve.ttf',

    /* -- bang mau - MANG SO, xem ghi chu dau file ------------------------- */

    C: {
        ink:        [236, 240, 236],
        ink2:       [156, 186, 168],
        gold:       [255, 214,   0],

        // DIEM LA LE (§4 muc 4): doi sang XANH khi <= 10. Hai mau phai khac han
        // nhau ngoai nang - day la tin hieu duy nhat bao "ho fight duoc rui ro thap".
        ptsHigh:    [232, 176, 120],
        ptsLow:     [120, 240, 160],

        // Hai nhan trang thai cua §4. Mau phai KHAC NHAU: chay va bi de la hai
        // hinh phat khac nhau va nguoi moi rat hay lan chung.
        burned:     [244, 108,  72],    // BURNED - chua ha bo nao, tra gap doi
        burnedBg:   [ 62,  22,  16, 230],
        blocked:    [255, 176,  64],    // BLOCKED - bi sapaw, mat quyen fight
        blockedBg:  [ 58,  40,  10, 230],

        meldBox:    [ 10,  34,  24, 190],
        meldEdge:   [ 92, 176, 132, 200],
        meldMine:   [120, 240, 160, 220],   // vien bo cua CHINH minh
        // Bo dang nhan duoc la keo tren tay thi sang len (§4).
        meldHot:    [255, 214,   0, 235],
        cardHint:   [120, 240, 160, 235],

        tableRail:  [  6,  26,  18, 235],
        tableRailE: [ 74, 130, 102, 190],
        tableFelt:  [ 20,  70,  50, 235],
        tableEdge:  [110, 196, 146, 150],

        seatBox:    [ 10,  30,  22, 170],
        seatEdge:   [ 76, 132, 104, 170],
        seatTurn:   [255, 214,   0, 230],

        btn:        [ 40, 120,  78, 240],
        btnEdge:    [120, 226, 160, 220],
        btnOff:     [ 44,  58,  50, 220],
        btnOffEdge: [ 92, 108,  98, 160],
        btnHot:     [190,  76,  56, 245],
        btnHotEdge: [255, 150, 120, 220],
        // Nut co quang cao: nen TOI hon nut thuong + vien VANG. Hai tin hieu chu
        // khong mot, vi nguoi choi mu mau xanh-do van doc duoc do sang.
        btnAd:      [ 26,  74,  58, 240],
        btnAdEdge:  [255, 214,   0, 200],

        panel:      [ 12,  38,  27, 244],
        panelEdge:  [ 92, 176, 132, 210],
        win:        [120, 240, 160],
        lose:       [244, 132, 132],

        CLOCK_OK:   [120, 240, 160],
        CLOCK_LOW:  [244,  92,  76],
        CLOCK_TRACK:[  0,   0,   0, 110]
    }
};

// Cho tools/tongits-sim.js require() thang duoi node - xem ghi chu dau file.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TongitsDefs: TongitsDefs };
}
