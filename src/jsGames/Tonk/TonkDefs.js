/**
 * Tonk - TonkDefs.js - diem la, mac dinh luat, bang cong tac bien the, muc cuoc,
 * can gat cua bot, nhip quang cao, bang mau.
 *
 * -- VI SAO FILE NAY KHONG DUOC CHAM `cc` ------------------------------------
 *
 * Giong het ly do da ghi o GinDefs.js: TonkState cham diem bang dung may con so
 * o day (STAKE, MATCH_HANDS, TURN_CAP), nen `tools/tonk-sim.js` require TonkState
 * la keo theo file nay. Mot dong `cc.color` thoi la node nem ReferenceError ngay
 * luc nap, va cach chua duy nhat luc do la chep so sang tool - tuc la hai bo luat
 * lech nhau, dung thu da phai tra gia o King Match (#420, #424).
 *
 * Nen MAU O DAY LA MANG [r,g,b] hoac [r,g,b,a]. TonkTable.js co ham `tonkC()`
 * dung cc.color ngay luc dung.
 */

var TonkDefs = {

    /* -- bang cong tac bien the (06 §1.7) --------------------------------- */

    /**
     * Mac dinh cua tam cong tac. Sanh cho nguoi choi doi, roi truyen NGUYEN CUM
     * nay vao TonkState; TonkBot doc lai dung cum do qua `view.rules`.
     *
     * Bot choi theo luat khac nguoi la loi te nhat co the co (§1.7), nen KHONG
     * duoc co ban sao thu hai cua bang nay o bat ky dau.
     */
    RULES: {
        deal: 5,                // so la chia. Bien the 7 la cho ban 2-3 nguoi
        tonkLow: 11,            // tong <= nguong nay la "tonk", thang ngay. Co vung choi 13
        tonkHigh: true,         // tong 49/50 cung thang ngay
        dropAnytime: true,      // TAT => chi duoc drop khi diem tay <= DROP_TIGHT_MAX
        hitOpponent: true,      // TAT => chi duoc ghep vao bo cua chinh minh
        // 17/09 (anh chot): TAT - ghep duoc vao bo tren ban ngay ca khi minh
    // chua ha bo nao. Truoc day bat, nen nut HIT khoa cam va khong noi vi sao.
    mustSpreadToHit: false, // phai ha duoc it nhat mot bo roi moi duoc ghep
        aceHighRun: false,      // Q-K-A la run hop le. Xem ghi chu ACE_HIGH_LOCKED
        mustUseDiscard: false   // lay la bai thai thi phai dung ngay trong luot do
    },

    /**
     * Cong tac `aceHighRun` DANG BI KHOA O false va khong hien trong cai dat.
     *
     * Ly do: dinh nghia run nam trong GinMeld/CardAI, va hai file do dung chung
     * cho Klondike-khong, cho Gin Rummy VA Tonk (sau nay ca Tongits). Bat A cao
     * cho rieng Tonk nghia la sua tang luat dung chung cua ba game - dung loai
     * thay doi ma tai lieu 00 §4 canh bao. Khi nao GinMeld duoc doi han sang
     * CardKit thi mo cong tac nay bang mot tham so cua `allMelds`, khong phai
     * bang mot ban sao thu hai cua ham xep bo.
     */
    ACE_HIGH_LOCKED: true,

    // Nguong "tay nhe" khi tat dropAnytime (§1.7, cot ghi chu).
    DROP_TIGHT_MAX: 5,

    // 14/09 (anh chot): KHONG drop o luot dau cua minh (moi nguoi phai di it
    // nhat mot luot), va sau khi co ai HA BO thi khoa drop DROP_LOCK_TURNS luot
    // (3 luot = mot vong ban 3 nguoi) cho doi thu kip gom bo. Ban ve 3 cham tron
    // mo dan tren nut DROP.
    // Dot 12 (14/09): co theo game. BANNER = banner trong ban (bo cuc tu bop);
    // dong CHEAT trong menu (sua coin, xep bai van sau): 31/10 theo ten goi - TgKit.cheatOn.
    BANNER: false,
    RIG_MAX: 7,

    DROP_FROM_TURN: 2,
    DROP_LOCK_TURNS: 3,

    /* -- ban va tran (§1.1, §1.6) ----------------------------------------- */

    PLAYERS_MIN: 3,             // 11/09: Tonk luon 3 nguoi (bo lua chon 2/4)
    PLAYERS_MAX: 4,             // ghe du truoc cho 4 (khong con chon duoc)
    PLAYERS_DEFAULT: 3,         // nguoi + 2 bot (anh chot 11/09; truoc la 4)

    STAKE_DEFAULT: 50,
    STAKE_CHOICES: [25, 50, 100, 250],

    /**
      * BANG CHI TRA, tinh bang SO LAN MUC CUOC (anh chot 20/09).
      *
      * Khong co "von chip" nao het: moi van chi la mot lan cong tru GOLD theo
      * muc cuoc, y nhu Tongits. He so la cua NGUOI THUA - moi nguoi thua tra
      * `stake * he so`, gop lai thanh phan cua nguoi thang.
      */
    PAY: {
        TONK:     2,            // tonk ngay luc chia bai
        GO_OUT:   2,            // ha het bai
        // DROP la cuoc cua NGUOI DROP voi TUNG nguoi con lai (anh chot 21/09):
        // drop dung thi moi nguoi con lai tra 2 x; bi bat thi nguoi drop tra
        // 2 x cho MOI nguoi con lai. Khong co "nguoi thu ba tra 1 x" gi ca.
        DROP:     2,
        DECK_OUT: 1             // het bai, so diem - mot lan
    },

    MATCH_HANDS: 10,            // mot tran = 10 van

    /**
     * Tran so LUOT trong mot van, ke ca luot cua bot.
     *
     * Day KHONG phai luat Tonk, day la chot an toan. Boc bai thai khong lam voi
     * noc, nen mot ban ma ai cung boc bai roi bo lai la van chay mai khong het:
     *   A lay X bo Y  ->  B lay Y bo X  ->  A lay X bo Y  ->  ...
     * Trang thai lap vong, khong ai thua, noc khong voi mot la nao. Luat "khong
     * duoc bo lai chinh la vua lay tu bai" (TonkState.legalMoves) chan duoc vong
     * mot buoc, nhung khong chan duoc vong hai buoc nhu vi du tren. Cham tran nay
     * thi xu nhu HET NOC: so diem, thap nhat thang.
     *
     * 200 la xa moi van that (do bang tonk-sim: van dai nhat trong 50.000 van la
     * 41 luot), nen no khong bao gio doi ket qua cua mot van binh thuong.
     */
    TURN_CAP: 200,

    /* -- can gat cua bot (§7.1 - §7.5) ------------------------------------ */

    // §7.2(c) - lay la bai khi no lam diem tay giam it nhat ngan nay. Chi
    // NORMAL/HARD tinh dieu kien nay; EASY di theo luat "khop bac hoac chat".
    TAKE_GAIN_MIN: 6,

    // §7.2 dieu kien phu dinh cua HARD: la chi loi 2-3 diem thi KHONG lay khi
    // tren ban dang co nguoi sap di het bai. Lay la bai la de lo minh dang gom
    // gi, ma tay Tonk chi 5 la nen lo mot thong tin la mat mot phan tu bi mat.
    TAKE_INFO_MAX: 3,
    NEAR_OUT_CARDS: 2,          // doi thu con <= ngan nay la tren tay = "sap di het"

    // §7.3 - NORMAL giu bo khi noc con nhieu va tay da nhe (dang cho tonk-out).
    HOLD_STOCK_MIN: 15,
    HOLD_PTS_MAX: 11,
    // §7.3 - HARD giu bo khi so la CHUA LO co the ghep vao bo do >= ngan nay.
    HOLD_FEEDERS: 3,

    /**
     * §7.4 - nguong drop cua EASY va NORMAL. TAT CA SO O KHOI NAY LA SO DO,
     * khong phai so uoc; do bang `node tools/tonk-sim.js 50000` (ban 4 nguoi,
     * ba ghe con lai NORMAL - dung co mau §7.6 doi). Muon doi thi doi bang
     * `--set` roi do lai, dung sua thang o day giua chung thi nghiem.
     *
     * DROP_EASY_MAX = 18 trong nhu qua CAO cho mot bot "de", nhung do ra dung
     * chieu nguoc lai: tren ban 4 nguoi, drop thang thu tien CA BA nha con
     * bi bat chi mat 2 lan cuoc, nen drop bua van co lai. Cai lam EASY yeu la
     * no BI BAT 33.8% - dung dang "nguoi moi thay tay nhe la ha ngay".
     * Ha nguong xuong 13 thi EASY chi con thang 15.2% nhung bi bat 24.2%,
     * tuc la ra khoi moc 35-45% cua tai lieu con xa hon.
     *
     * Do 50.000 van moi cap (moc §7.6 trong ngoac):
     *   EASY    thang 17.3% (14-18)  bi bat 33.8% (35-45)
     *   NORMAL  thang 24.8% (24-27)  bi bat 19.1% (20-28)
     *   HARD    thang 32.0% (32-37)  bi bat 15.4% (12-18)
     * Ba cot thang deu vao moc. Hai cot bi bat cua EASY/NORMAL thap hon moc
     * 1 diem; da quet ca hai can gat den khi mot trong hai moc phai vo moi
     * dat duoc cot kia, nen chot o day va ghi lai cho lech nay.
     *
     * Do o co mau nho hon thi HARD doc 31.9% (20.000 van), tuc la RA khoi moc
     * §7.6 nhung chi vi nhieu - do la ly do chot theo co mau 50.000 van ma tai
     * lieu doi, khong phai chay theo con so de hon.
     */
    DROP_EASY_MAX: 18,
    DROP_NORMAL_MAX: 11,
    DROP_NORMAL_OPP_SPREADS: 2, // NORMAL khong drop khi co doi thu da ha >= 2 bo

    // §7.4 - EV cho HARD. `EV(cho) = WAIT_RATE * stake * so luot con lai uoc tinh`.
    // 0.03 chu khong phai 0.15: o 0.15 thi HARD gan nhu khong bao gio drop
    // (thang 26.7%), o 0.03 thi thang 32.0% ma bi bat van trong moc.
    WAIT_RATE: 0.03,
    WAIT_TURNS_CAP: 6,          // tran cua "so luot con lai", khong thi dau van EV cho luon thang

    // Do rong cua duong logistic uoc luong P(diem ho > diem minh). Cang nho thi
    // bot cang tin vao uoc luong cua minh, tuc la drop bao hon.
    // 0.25 la diem dung: ha tiep xuong 0.15 thi HARD thang 32.0% nhung bi bat
    // vot len 31.2%, vo han tren 18% cua moc §7.6.
    EST_SPREAD_K: 0.25,
    EST_SPREAD_MIN: 3,
    // Moi lan doi thu lay la tu bai thai thi ha uoc luong diem tay ho ngan nay
    // phan tram - lay bai la dau hieu bai ho dang gom duoc (§7.4).
    EST_TAKE_DISCOUNT: 0.06,
    // Moi VONG da di qua thi ha uoc luong them ngan nay phan tram. Xem ghi chu
    // trong TonkAI.estOppPoints. 0.08 la so chinh bang `--calib`: uoc luong
    // lech deu -0.2 diem (HARD: 0.0), sai so tuyet doi trung binh 5.1 diem. De
    // 0.05 nhu ban dau thi bot uoc cao hon that +3.4 diem, tuc la luc nao cung
    // tuong minh dang dan, drop bua.
    EST_TURN_DISCOUNT: 0.08,

    // §7.5 - he so cong thuc cham la bo. Dat ten theo dung dong trong tai lieu.
    DISC_WAIT: 0.6,             // pha bo cua chinh minh
    DISC_FEEDS: 4.0,            // dang bai cho bo TREN BAN
    DISC_OPP_READ: 3.0,         // khop thu doi thu dang gom (chi HARD)
    DISC_DEAD: 0.5,             // la "chet", cung bac da lo nhieu

    /* -- nhip suy nghi (08-BOT-CHUNG luat 4) ------------------------------ */

    // complexity truyen vao CardBot.thinkDelay. KHONG phu thuoc cap do - neu
    // khong, nguoi choi doc duoc do kho qua thoi gian nghi.
    CX_DRAW: 0.25,
    CX_SPREAD: 0.45,
    CX_DISCARD: 0.55,
    CX_DROP: 1,

    /* -- dong ho dem nguoc moi luot --------------------------------------- */

    // Bot: CA LUOT (rut + ha/ghep + bo la) gon trong ngan nay, khong phai moi
    // nuoc mot lan. Mot luot bot co toi ba nuoc; neu tinh rieng tung nuoc thi
    // 2-5 giay mot nuoc thanh 6-15 giay mot ghe, ba ghe la nguoi choi ngoi cho
    // gan mot phut moi den luot minh.
    BOT_TURN_MIN: 2.0,
    BOT_TURN_MAX: 5.0,

    // Nguoi choi: dem theo TUNG PHA. Rut bai la mot quyet dinh nho (PRE_DRAW),
    // ha/ghep/bo la la quyet dinh lon (POST_DRAW) nen cho rong hon.
    USER_PRE_SEC: 12,
    USER_POST_SEC: 20,

    // Ba giay cuoi: nhap nhay + mau da chuyen han sang do.
    CLOCK_WARN_SEC: 3.0,
    CLOCK_BLINK_HZ: 4.0,

    // Ba mau dong ho nam trong bang mau `C` o cuoi file, khong o day: TonkTable
    // doc chung qua TonkDefs.C.CLOCK_*, va de lac ra ngoai `C` la ca ban choi
    // chet cam ngay luc dung (TonkTable.c doc a[0] cua undefined) - dung loi da
    // lam anh bam PLAY thay treo game.

    /* -- phan thuong coin ------------------------------------------------- */

    // Chip trong van CHINH LA coin cua vi chung (CardProfile). Nen o day chi con
    // phan thuong ngoai le: thang ca tran.
    COIN_MATCH_WIN: 120,        // = TgKit.MATCH_REWARD.win (nhi 40), doc tu TgKit (18/09)
    COIN_TONK_BONUS: 30,        // thuong them khi thang bang tonk luc chia bai

    /* -- gia vat pham o sanh ---------------------------------------------- */

    // Chi ban DUNG MOT thu, cung ly do da ghi o GinDefs: bay mot quay bon o ma ba
    // o vo nghia thi cua hang trong nhu chep tu game khac sang.
    PRICE_PEEK: 150,            // xem bai mot bot trong mot luot

    /* -- quang cao (§5) --------------------------------------------------- */

    // Van Tonk chi 1-3 phut nen quang cao theo TRAN chu khong theo van: cu 3 van
    // moi chieu mot lan, va van co san thoi gian.
    AD_EVERY_HANDS: 3,
    AD_HAND_FLOOR_MS: 90000,
    AD_PLACEMENT: 'Tonk',

    /* -- khung man (§4) --------------------------------------------------- */

    W: 800,
    H: 500,

    // Hind Madurai Bold (OFL) lay tu bo art Tongits Go, xem
    // tools/extract_tonk_art.py. Chi dung cho nhan ASCII - cung luat voi
    // font_helve cu. Chu tieu de / nut dung TonkUi.FONT_TITLE (Paytone One).
    FONT: 'res/Tonk/HindMadurai-Bold.ttf',

    /* -- bang mau - MANG SO, xem ghi chu dau file ------------------------- */

    /** Bang tong ket tu sang van sau khi nguoi choi khong bam NEXT HAND. */
    RESULT_AUTO_SEC: 5,

    // Ten + avatar bot: TgKit.NAMES_F/M, AV_F/M (dung chung ba game).

    C: {
        ink:        [236, 240, 236],
        ink2:       [224, 238, 232],   // sang hon (cu 156,186,168 chim vao khan xanh)
        gold:       [255, 214,   0],

        // DIEM TAY (§4): thuong -> xanh khi <= tonkLow -> cam khi <= 5. Ba mau
        // phai khac nhau ro ngoai nang, day la tin hieu duy nhat bao "drop duoc".
        ptsHigh:    [232, 176, 120],
        ptsLow:     [120, 240, 160],
        ptsTonk:    [255, 176,  64],

        spreadBox:  [ 10,  34,  24, 190],
        spreadEdge: [ 92, 176, 132, 200],
        // Bo dang nhan duoc la keo tren tay thi sang len (§4).
        spreadHot:  [255, 214,   0, 235],
        // Vien xanh cho la ha duoc.
        cardHint:   [120, 240, 160, 235],

        // MAT BAN giua (#602). Vien ngoai (rail) TOI hon ni nen, long ban SANG
        // hon ni nen: hai buoc sang nguoc chieu nhau thi mat ban noi han ra khoi
        // nen, mot buoc thoi thi no chim vao va doc nhu mot vet ban.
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

        // Dong ho dem nguoc (#600): chay tu xanh la sang do theo phan thoi gian
        // CON LAI. TRACK la ranh nen, luon toi va trong suot mot nua.
        CLOCK_OK:   [120, 240, 160],
        CLOCK_LOW:  [244,  92,  76],
        CLOCK_TRACK:[  0,   0,   0, 110]
    }
};

// Cho tools/tonk-sim.js require() thang duoi node - xem ghi chu dau file.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TonkDefs: TonkDefs };
}
