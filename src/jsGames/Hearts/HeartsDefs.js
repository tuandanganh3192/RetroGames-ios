/**
 * Hearts — HeartsDefs.js — hang so tran, thuong, gia vat pham, bo cuc, bang mau.
 *
 * ── FILE NAY KHONG DUOC CHAM `cc` ────────────────────────────────────────
 *
 * `tools/hearts-sim.js` require() HeartsState + HeartsAI de chay hang nghin tran
 * duoi node. Mot dong `cc.color` o day la bo mo phong nem ReferenceError ngay luc
 * nap, va cach chua nhanh nhat luc do se la CHEP may con so sang tool — tuc hai
 * bo luat lech nhau, dung cai gia da tra o King Match (#420, #424).
 *
 * Nen MAU O DAY LA MANG [r,g,b] hoac [r,g,b,a]. `HeartsTable.c()` dung cc.color
 * ngay luc dung. Cung cach GinDefs / SpadesDefs dang lam.
 *
 * ── BO CUC 800x500, CHOT MOT CHO ─────────────────────────────────────────
 *
 * Bon nguoi ngoi bon phia nen moi toa do deu la "phia nao" chu khong phai mot
 * cot thang. Rai magic number trong HeartsTable la moi lan nhich mot cho phai di
 * tim ba cho khac — nhom het vao `L` duoi day. Bo so lay NGUYEN cua Spades: hai
 * ban co cung hinh (bon ghe vay quanh mot chu thap), lech vai pixel giua hai game
 * canh nhau trong luoi chi lam mat phai hoc lai mot lan nua.
 *
 *      y 500..448   thanh HUD cua CardTable
 *      y 448..390   BAC: quat bai up + bang ten
 *      y 390..170   giua ban: vong dang danh, hai ben la TAY / DONG
 *      y 170..120   bang ten NAM + diem phat tung ghe
 *      y 120..30    tay bai nguoi choi
 */

var HeartsDefs = {

    /* ── moc tran (§1.5) ─────────────────────────────────────────────────── */

    // 02/10 (anh chot "chon moc 50", anh soi "dat 75 kha lau"): tran dung khi co
    // nguoi cham 50 diem. Do bang cung bot cua game (3000 tran moi o, ghe 0 la
    // NORMAL dong vai nguoi choi, ba ghe kia cung mot muc):
    //
    //      moc   van / tran   tran qua 12 van   ghe 0 thang (EASY / NORMAL / HARD)
    //       50     5,1-5,3          0%              61% / 27% / 20%
    //       60     6,2-6,5          0%              64% / 26% / 19%
    //       75     7,9-8,3          0%              70% / 27% / 19%
    //      100    10,7-11,5       15-30%            75% / 26% / 18%
    //
    // Tren may (BlueStacks) mot van ~2,7 phut: 75 diem la ~21-22 phut mot tran,
    // 50 diem ~14 phut.
    //
    // 100 la luat pho thong, bo tu truoc: bon bot manh xap xi nhau nen diem chia
    // deu, khong ai but len, 15-30% so tran qua 12 van - vuot moc "duoi 8%" cua
    // §9.6, ma §9.6 cho HA MOC thay vi lam bot te di. Xuong tiep 50 la anh chot
    // theo thoi gian that, khong phai vi moc 12 van.
    //
    // Cai gia phai tra, ghi ra day de khong ai "sua lai cho dep": tran ngan thi
    // NHIEU HEN XUI hon, ti le thang truoc bot EASY tut 70% (75) -> 61% (50), duoi
    // dai 68-76% cua §9.6. Truoc NORMAL / HARD gan nhu khong doi. Diem TB moi van
    // - thuoc do do kho THAT - khong doi, xu moi van cung khong doi; chi bang ket
    // tran (thuong nhat, nut x2) den thuong hon.
    //
    // Sanh da bo bang SETUP nen MOI NGUOI choi dung moc nay (`HeartsTable.getTarget`).
    MATCH_TARGET: 50,

    // Ba tuy chon luat, ca ba MAC DINH TAT (§1.4, §1.5).
    //   OLD_MOON     : ban trang thi nguoi ban -26 thay vi ba nguoi kia +26.
    //   SHOOT_SUN    : an tron ca 13 vong thi ba nguoi kia +52.
    //   ERASE_100    : co nguoi DUNG 100 thi danh them cho toi khi co nguoi vuot.
    // Bat bat cu cai nao la doi han cach doc bang diem, nen chung nam o day chu
    // khong rai trong HeartsState.
    OLD_MOON: false,
    SHOOT_SUN: false,
    ERASE_100: false,

    /* ── nhip dien hoat ──────────────────────────────────────────────────── */

    BEAT: 0.34,             // nghi giua hai nuoc bai
    TRICK_HOLD: 0.62,       // du 4 la thi dung ngan nay giay TRUOC khi gom
    TRICK_FLY: 0.30,
    PASS_FLY: 0.42,         // ba la bay sang nguoi nhan

    /* ── tien (15/09, anh chot: cung co che moi-van-mot-khoan cua ca 8 game) ── */

    // Moi van: (trung binh diem phat cua ban - diem phat cua minh) x don vi.
    // Tong bon nguoi luon bang 0 (dung cach Hearts ngoai doi an tien theo
    // diem). Van sach 0 diem an ~6,5 diem, ban trang an 19,5 diem, om Q♠ mat
    // ~10 diem - nen don vi 5 la mot van dao dong ±30…±100 coin.
    // Ket tran (cham MATCH_TARGET) thap nhat + TgKit.MATCH_REWARD.win.
    UNIT_CHOICES: [2, 5, 10],
    UNIT_DEFAULT: 5,
    BROKE_PTS: 20,          // vi < don vi x 20 (om Q♠ + vai tim) la pha san -> ve sanh
    FORFEIT_PTS: 15,        // 20/09: bo tran giua chung = thua don vi x 15 (xem TgKit._tgHandRisk)

    /* ── quay hang o sanh ────────────────────────────────────────────────── */

    // Ban DUNG MOT mon, cung ly do da ghi o SpadesDefs: bay bon o ma ba o vo
    // nghia thi cua hang trong nhu chep tu game khac.
    //
    // Mon nay la "xem bai mot doi thu" — thu duy nhat trong Hearts vua giup that
    // vua khong pha luat. Cho nguoi moi, cau hoi kho nhat la "ai dang giu Q♠";
    // nhin mot tay bai mot lan tra loi dung cau do ma khong tra loi ho cau "danh
    // la nao".
    PRICE_PEEK: 150,
    PEEK_SEC: 4.0,

    /* ── quang cao (§6) ──────────────────────────────────────────────────── */

    // San giua hai lan chieu o cu tap NEXT HAND. 45 giay la con so cua §6; Spades
    // dung 75 giay vi tran 500 diem cua no dai gap doi. Mot tran Hearts toi 50
    // diem chi ~5 van nen san thap hon van khong ra qua nhieu quang cao.
    AD_HAND_FLOOR_MS: 45000,
    AD_PLACEMENT: 'Hearts',

    // 14/09 (vo Tongits Go): dong ho luot cua minh, dong CHEAT trong menu (ban test), banner trong ban.
    USER_SEC: 15,
    BANNER: false,

    // "Danh lai vong vua roi" — mot luot moi TRAN, doi mot quang cao thuong.
    REPLAY_PER_MATCH: 1,

    // ...va chi MOI khi vong vua roi nang tu ngan nay diem tro len.
    //
    // Khong co nguong nay thi hop hoi nhay ra moi lan nguoi choi an mot con co le
    // — ba bon lan mot van. Vua phien, vua tieu cai luot cuu duy nhat cua ca tran
    // vao mot vong dang 1 diem. Nguong 5 nghia la: Q♠ (13 diem) hoac mot vong day
    // co. Do la hai truong hop nguoi choi that su muon danh lai.
    REPLAY_MIN_PTS: 5,

    /* ── khung man ───────────────────────────────────────────────────────── */

    W: 800,
    H: 500,

    FONT: 'res/fonts/font_helve.ttf',

    /* ── ten bon cho ngoi ────────────────────────────────────────────────── */

    // Thu tu khop seat 0..3 cua HeartsState. ASCII sach: font_helve chi co 246
    // codepoint va thieu glyph thi no ve ra ca mot doan thong bao "Font chu UTM
    // su dung..." nuong san trong file (xem CardTable._buildHud). Day cung la ly
    // do khong co ky tu ♥ hay ♠ o bat cu nhan nao trong game nay.
    //
    // ── VI SAO GHE 1 LA TAY CHU KHONG PHAI DONG (khac Spades) ────────────
    //
    // `TrickKit.nextSeat` la +1, tuc thu tu di la 0 → 1 → 2 → 3, va trong bai la
    // "nguoi ke tiep" = "nguoi ben TRAI minh". Nguoi choi ngoi o day man hinh
    // nhin len ban, nen ben trai cua ho la MEP TRAI man hinh. Vay ghe 1 phai ve o
    // mep trai — tuc no la TAY (West), con ghe 3 la DONG.
    //
    // Spades ve nguoc lai (ghe 1 o mep phai) va khong sao ca, vi Spades khong bao
    // gio noi chu "trai"/"phai" o giao dien. Hearts thi noi: van dau la PASS LEFT
    // (`PASS_OFFSET[0] = 1`). Neu bung nguyen bo cuc Spades sang thi mui ten "PASS
    // LEFT" se chi sang nguoi o mep PHAI — sai ngay o van dau tien, va la kieu sai
    // ma nguoi choi khong bao gio bao cao, ho chi thay game lung tung.
    SEATS: ['SOUTH', 'WEST', 'NORTH', 'EAST'],

    // Nhan huong chuyen bai, khop HeartsState.PASS_OFFSET.
    PASS_LABEL: ['PASS LEFT', 'PASS RIGHT', 'PASS ACROSS', 'HOLD HAND'],

    /* ── bo cuc, xem so do dau file ─────────────────────────────────────── */

    L: {
        handY: 78,              // tam tay bai nguoi choi
        handScale: 0.80,
        handStep: 48,           // buoc giua hai la ke nhau
        handLift: 20,           // la dang chon nho len ngan nay (§5 muc 3)

        botScale: 0.30,
        botStep: 13,

        // ── NGAN SACH DOC, DO CHU KHONG DOAN (#572) ─────────────────────
        //
        // `CardSprite` co danh nghia 72x101 — KHONG phai 144x202 cua khung
        // atlas, sprite con tu thu 0,5. Cao that mot la = 101 * scale:
        //   tay bai 0,80 -> 80,8 · la vong 0,62 -> 62,6 · bai up 0,30 -> 30,3
        //
        // Cot phia BAC la cho chat nhat. Tu mep tren la vong BAC len day thanh
        // HUD (`top` = H - 52 = 448) phai nhet vua: bang ten cao 44 + quat bai
        // up cao 30,3 + ba khe ho. Voi trickScale 0,72 cu, la vong BAC an len
        // tan 386 nen chi con 62 don vi cho 74,3 don vi do — quat bai bi day
        // xuong cat ngang dong ten, dung loi #572 do tren may ben Spades. Ha
        // scale con 0,62 mo ra 89,7 don vi, khe ho ~5 moi cho.
        //
        // Phia NAM chan o duoi: mep tren tay bai o 118,4 nen bang ten NAM
        // khong xuong duoi 144, keo theo la vong NAM khong len tren 171. Hai
        // dau ep lai la ly do trickY phai nam quanh 265.
        //
        // Toa do Y cua bang ten va quat bai KHONG de o day: chung tinh theo
        // `this.top` ben HeartsTable._build / _seatFan, vi `top` phu thuoc
        // HUD_H cua CardTable chu khong phai hang so cua game.

        sideX: 108,             // tam quat bai TAY (DONG lay W - sideX)

        // trickX BO KHONG DUNG: 400 la nua cua co THIET KE 800, ma man that
        // rong 888,9 (xem #570). HeartsTable tu tinh `this.cx = this.W / 2`.
        trickY: 265,
        trickScale: 0.62,
        trickDX: 84,            // la cua TAY/DONG lech ngang ngan nay
        trickDY: 62,            // la cua NAM/BAC lech doc ngan nay

        southPlateY: 145
    },

    /* ── bang mau — MANG SO, xem ghi chu dau file ───────────────────────── */

    C: {
        ink:        [236, 240, 236],
        ink2:       [156, 186, 168],
        gold:       [255, 214,   0],

        // Ghe cua NGUOI CHOI va ba ghe may. Hearts danh le nen khong co mau
        // "phe" nhu Spades — chi can tach minh ra khoi ba nguoi con lai.
        me:         [126, 216, 255],
        foe:        [226, 232, 226],

        // Bang ten cua nguoi DANG DEN LUOT. Sang han len, khong dung vien manh:
        // ban co bon bang giong nhau, vien 2px khong du de mat bat duoc luot da
        // chuyen sang ai.
        turnEdge:   [255, 236, 140, 235],
        plate:      [ 14,  44,  32, 232],
        plateEdge:  [ 78, 142, 108, 190],

        // Do cua co / Q♠. Dung cho quang sang duoi Q♠ khi no ra ban (§5) va cho
        // chi bao "HEARTS BROKEN".
        heart:      [255, 118, 118],
        // `heartOff` nam giua man, tren vung sang bau duc cua mat ban. Ban dau la
        // [126,156,136] — do ra 2,5:1, duoi ca nguong 4,5:1, nen dong
        // 'HEARTS: SAFE' gan nhu tang hinh. Keo len 4,6:1 nhung van du xin so voi
        // mau do `heart` de luc bai co bi pha van thay ro la CO GI DO DOI.
        heartOff:   [176, 200, 186],
        qsGlow:     [220,  40,  40, 190],

        // Diem phat: cang cao cang do. Nguoi choi phai doc duoc "minh dang thua"
        // ma khong can so sanh bon con so.
        ptsOk:      [156, 186, 168],
        ptsWarn:    [255, 176, 110],
        ptsBad:     [255, 122, 122],

        moon:       [212, 168, 255],

        btn:        [ 40, 120,  78, 240],
        btnEdge:    [120, 226, 160, 220],
        btnOff:     [ 44,  58,  50, 220],
        btnOffEdge: [ 92, 108,  98, 160],
        btnHot:     [190, 132,  36, 245],
        btnHotEdge: [255, 208, 110, 220],

        panel:      [ 12,  38,  27, 244],
        panelEdge:  [ 92, 176, 132, 210],

        win:        [120, 240, 160],
        lose:       [244, 132, 132]
    },

    // Diem phat trong VAN vuot ngan nay thi to cam, vuot PTS_BAD thi to do. Bay
    // diem la qua nua phan chia deu (26/4 = 6,5) — tuc da lo mot van roi.
    PTS_WARN: 7,
    PTS_BAD: 14
};

// Cho tools/hearts-sim.js require() thang duoi node — xem ghi chu dau file.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HeartsDefs: HeartsDefs };
}
