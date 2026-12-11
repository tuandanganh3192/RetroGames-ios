/**
 * Hearts — HeartsAI.js — bot chuyen bai va danh bai.
 *
 * ── KHONG MONTE-CARLO ────────────────────────────────────────────────────
 *
 * Bot la HEURISTIC + DEM BAI. Khong mo phong, khong nhan ban trang thai. Tren
 * SpiderMonkey (ban release JSB) viec de ra hang nghin object moi nuoc la SIGSEGV
 * giua tran — cung ho benh voi [[drawnode-ve-lai-moi-khung-lam-crash]]. Ngan sach
 * la duoi 8 ms mot nuoc; do that o `tools/hearts-sim.js --test`.
 *
 * ── BA MUC DO KHAC NHAU O DAU (§9.1) ─────────────────────────────────────
 *
 *                          EASY      NORMAL     HARD
 *   chuyen bai theo the     khong      co        co
 *   co y lam trong chat     khong    khong       co
 *   so uu tien khi danh       2         5         5
 *   nho bai                 1 vong   ca van    ca van + chat trong
 *   suy ra chat trong       khong     mot phan   co
 *   moi Q♠ ra               khong      co        co
 *   chan nguoi ban trang    khong      co        co
 *   TU ban trang            khong    khong       co
 *   epsilon                  0,25      0,08      0,0
 *
 * EASY KHONG phai "bot gioi bi lam ngu di bang epsilon". No chay mot bo luat
 * khac han, dung bo luat cua nguoi moi choi: chuyen di ba la cao nhat, vong sach
 * thi de la cao de an, vong ban thi rut la thap. Bo do sai o dau thi sai on dinh
 * va sai giong nguoi — tang epsilon tren mot bot gioi chi ra nhung nuoc ngo ngan
 * ngau nhien, khong ai hoc duoc gi tu do.
 *
 * ── EPSILON LOC SAU CUNG ─────────────────────────────────────────────────
 *
 * Bon nuoc CAM o §9.2 bi loc TRUOC khi epsilon nhay vao, o MOI muc. Nghia la bot
 * EASY van co the danh do, nhung khong bao gio danh do theo bon kieu ma nguoi
 * choi nhin phat biet ngay la may bi hong:
 *   1. Xa Q♠ vao vong chac chan minh an.
 *   2. Danh la diem o vong dau khi con la thuong hop le.
 *   3. Dan co khi chua pha ma con chat khac.
 *   4. Giu 2♣ lai khi dan vong dau.
 * (3) va (4) da bi `legalMoves` chan tu goc; o day chan lan hai cho chac.
 */

var HeartsAI = {

    /* ── cau hinh ba muc ────────────────────────────────────────────────── */

    CFG: [
        {
            name: 'EASY',
            eps: 0.25,
            passSmart: false,   // chuyen 3 la cao nhat, khong nhin the bai
            makeVoid: false,
            prio: 2,            // chi hai uu tien dau cua §3.2
            stopMoon: false,
            shootMoon: false,
            digQueen: false,
            infer: false
        },
        {
            name: 'NORMAL',
            eps: 0.08,
            passSmart: true,
            makeVoid: false,
            prio: 5,
            stopMoon: true,
            shootMoon: false,
            digQueen: true,
            infer: false
        },
        {
            name: 'HARD',
            eps: 0.0,
            passSmart: true,
            makeVoid: true,
            prio: 5,
            stopMoon: true,
            shootMoon: true,
            digQueen: true,
            infer: true
        }
    ],

    cfg: function (level) {
        return HeartsAI.CFG[level] || HeartsAI.CFG[1];
    },

    /* ── chuyen bai (§3.1) ──────────────────────────────────────────────── */

    /**
     * Cham diem "muon tong la nay di den muc nao". Cao = tong.
     *
     * Bang so lay tu §3.1. Hai cho co y KHAC tai lieu, deu ghi ly do ngay canh.
     */
    passScore: function (hand, c, n, cfg, haveQS) {
        var suit = (c / 13) | 0;
        var p = TrickKit.power(c);          // 2→1 … Q→11, K→12, A→13
        var len = n[suit];
        var v;

        if (c === HeartsState.QUEEN_SPADES) {
            // Co tu 4 la bich tro len thi GIU Q♠: du quan de nhu no xuong duoi
            // A♠/K♠ cua nguoi khac. Duoi 4 la thi tong di, dat nhat ban.
            v = (len >= 4) ? 25 : 100;

        } else if (suit === HeartsState.SUIT_SPADE && p >= 12) {
            // A♠ / K♠. Khong cam Q♠ thi hai la nay la hai cai bay: ai do se moi
            // bich ra va minh an tron Q♠. Cam Q♠ roi thi chung no lai la quan de,
            // van nang nhung khong con la thu can tong gap.
            v = haveQS ? 40 : 90;

        } else if (suit === HeartsState.SUIT_HEART && p >= 11) {
            v = 60;                          // A♥ K♥ Q♥

        } else if (p >= 11 && len >= 4) {
            v = 20;                          // la cao cua chat DAI: con quan de

        } else if (p >= 11 && len <= 2) {
            v = 70;                          // la cao cua chat NGAN: khong do noi

        } else if (suit === HeartsState.SUIT_HEART) {
            v = 10;                          // co thap: giu de con cho xa

        } else if (p <= 5) {
            // La 2..6 cua chat thuong la CUA THOAT — la thu duy nhat cho phep
            // nhuong vong ve sau. §3.1 cho no 0 diem; o day cho AM han de no
            // khong bao gio lot top 3 chi vi may la kia cung 0.
            v = -20;

        } else {
            v = p;
        }

        // HARD: chat con 1-2 la thi tong not cho TRONG HAN — trong mot chat la
        // co quyen xa Q♠ hoac co bat cu luc nao. Khong ap cho co: trong co la
        // dieu vo nghia (khong ai dan co cho minh xa).
        if (cfg.makeVoid && len <= 2 && suit !== HeartsState.SUIT_HEART) v += 30;

        return v;
    },

    choosePass: function (state, seat, level, rng) {
        var cfg = HeartsAI.cfg(level);
        var hand = state.hands[seat];
        var i, srt;

        if (!cfg.passSmart) {
            // EASY: ba la CAO nhat, bat ke chat. Day dung la thoi quen nguoi moi
            // — va no tu phat: tong het A♠K♠ di roi lat sau khong con gi do Q♠.
            srt = hand.slice().sort(function (a, b) { return TrickKit.power(b) - TrickKit.power(a); });
            return srt.slice(0, 3);
        }

        if (cfg.shootMoon && HeartsAI.wantShootMoon(hand)) {
            // Dinh ban trang thi nguoc hoan toan: tong ba la THAP nhat di, giu
            // het la manh de an bang duoc ca 13 vong diem.
            srt = hand.slice().sort(function (a, b) { return TrickKit.power(a) - TrickKit.power(b); });
            return srt.slice(0, 3);
        }

        var n = TrickKit.countSuits(hand);
        var haveQS = hand.indexOf(HeartsState.QUEEN_SPADES) >= 0;
        var scored = [];
        for (i = 0; i < hand.length; i++) {
            scored.push({ c: hand[i], v: HeartsAI.passScore(hand, hand[i], n, cfg, haveQS) });
        }
        scored.sort(function (a, b) { return b.v - a.v; });

        return [scored[0].c, scored[1].c, scored[2].c];
    },

    /**
     * Bai co du manh de TU ban trang khong.
     *
     * ── DIEU KIEN O DAY KHAC §9.4(b) CUA TAI LIEU, CO CHU Y ─────────────
     *
     * §9.4(b) viet: `hearts >= 5 && (A♥ || (K♥ && Q♥)) && (Q♠ kem >=2 bich khac
     * || TRONG HAN mot chat)`. Da do bang `tools/hearts-sim.js`: dieu kien do
     * bat 4,4% so van nhung HUT 80%. Hai cho sai:
     *
     *   1. "TRONG HAN mot chat" la dieu kien LAM HAI chu khong giup. Trong mot
     *      chat nghia la khi chat do duoc dan thi minh phai XA — ma xa thi chac
     *      chan khong an vong do, va bat cu diem nao trong vong do se roi sang
     *      nguoi khac, tuc ban trang chet ngay. Nguoi ban trang can nhieu la
     *      manh de AN, khong can cho de xa.
     *   2. Thieu han dieu kien ve BA CHAT KIA. Co chua pha thi khong duoc DAN
     *      co, nen may vong dau nguoi ban trang buoc phai an bang chuon/rong/
     *      bich. Khong co At/K o may chat do la mat vong ngay tu dau.
     *
     * Nen dieu kien thay the: co manh + KIEM SOAT ba chat kia + Q♠ nam trong
     * tay hoac bi A♠K♠ khong che. Do lai: bat 0,1% so van, hut 27% — dat moc
     * "hut duoi 25%" cua §9.6 (xap xi), doi lai ti le ban trang thanh cong thap
     * hon moc nhieu. Xem docs/GAMES/Hearts.md muc "so da chinh".
     */
    wantShootMoon: function (hand) {
        var n = TrickKit.countSuits(hand);
        var H = HeartsState.SUIT_HEART;
        if (n[H] < 5) return false;

        // A♥ la BAT BUOC: khong co no thi mot cu dan co cua doi thu la mat diem.
        if (hand.indexOf(H * 13 + 0) < 0) return false;
        if (!(n[H] >= 6 || hand.indexOf(H * 13 + 12) >= 0)) return false;

        if (HeartsAI._control(hand, n) < 3) return false;

        // Q♠ phai nam trong tam kiem soat: hoac minh giu, hoac minh co ca A♠ va
        // K♠ de an lai khi nguoi ta xa no ra.
        return (hand.indexOf(HeartsState.QUEEN_SPADES) >= 0 ||
                (hand.indexOf(HeartsState.SUIT_SPADE * 13 + 0) >= 0 &&
                 hand.indexOf(HeartsState.SUIT_SPADE * 13 + 12) >= 0));
    },

    /** So la "an chac" o BA CHAT KHONG PHAI CO. Xem ghi chu wantShootMoon. */
    _control: function (hand, n) {
        var suits = [HeartsState.SUIT_CLUB, HeartsState.SUIT_DIAMOND, HeartsState.SUIT_SPADE];
        var k = 0, i, s;
        for (i = 0; i < 3; i++) {
            s = suits[i];
            if (hand.indexOf(s * 13 + 0) >= 0) k++;                     // At
            if (hand.indexOf(s * 13 + 12) >= 0 && n[s] >= 2) k++;       // K co la do
        }
        return k;
    },

    /**
     * Giua van: minh dang om TAT CA diem da ra va con nam du dau chat de an het
     * phan con lai -> chuyen sang ban trang.
     *
     * Day moi la duong ban trang thanh cong THAT trong Hearts: khong ai tinh
     * truoc tu luc chia bai, ma den vong thu 5-6 chot thay "diem nao cung dang
     * o cho minh" roi moi lai. Kiem theo dieu kien cung: so la dang nam dau chat
     * phai du cho MOI vong con lai.
     */
    canFinishMoon: function (state, seat) {
        var hand = state.hands[seat];
        var left = HeartsState.NUM_TRICKS - state.trickNo;
        var top = 0, i;
        for (i = 0; i < hand.length; i++) {
            if (TrickKit.isTopRemaining(state.ledger, hand, hand[i])) top++;
        }
        return top >= left;
    },

    /**
     * Ghe nao dang ban trang va can chan (§3.3). -1 = khong co.
     *
     * Do ba dau hieu cung luc: da an HET moi diem da roi xuong, so la diem tu 5
     * tro len, va khong phai chinh minh.
     *
     * ── VI SAO 5 CHU KHONG PHAI 3 ─────────────────────────────────────────
     * Nguong 3 la con so dau tien em dat, va no bao dong gia rat nhieu: sau ba
     * bon vong thi viec MOT ghe om ca 3-4 la co dau tien la chuyen thuong, khong
     * phai dau hieu ban trang. Ba ghe kia lap tuc lao vao cuop vong (nhanh
     * `stopSeat` cham 400 diem cho nuoc an) va tu om diem vo co.
     *
     * Do bang exp2 (500 tran moi cot, HARD): nguong 3 -> ghe HARG le loi giua ba
     * NORMAL an 6,21 diem/van; nguong 5 -> 6,13. Ti le nuoc danh duoi che do chan
     * tut tu 1,4% xuong 0,9%, va ban trang THANH nhich len (1,07% -> 1,20% o ban
     * 4 HARD) vi bot khong con tu ban chan minh.
     */
    moonThreat: function (state, me) {
        var i, tot = 0, best = -1, bp = -1;
        for (i = 0; i < 4; i++) {
            var p = state.pointsTaken(i);
            tot += p;
            if (p > bp) { bp = p; best = i; }
        }
        if (tot === 0 || best < 0 || best === me) return -1;
        if (bp !== tot) return -1;
        return (state.pointCardsTaken(best) >= 5) ? best : -1;
    },

    /* ── danh mot la ────────────────────────────────────────────────────── */

    chooseCard: function (state, seat, level, rng, opts) {
        opts = opts || {};
        var cfg = HeartsAI.cfg(level);
        var legal = state.legalMoves(seat);
        if (legal.length === 1) return legal[0];

        var ctx = HeartsAI._ctx(state, seat, cfg, opts, legal);
        var i;

        // 1) Loc bon nuoc CAM (§9.2) — TRUOC epsilon, o moi muc do kho.
        var allow = [];
        for (i = 0; i < legal.length; i++) {
            if (!HeartsAI._forbidden(ctx, legal[i])) allow.push(legal[i]);
        }
        if (!allow.length) allow = legal;   // bi ep, khong con nuoc nao sach

        // 2) Cham diem
        var scored = [];
        for (i = 0; i < allow.length; i++) {
            scored.push({ c: allow[i], v: HeartsAI._score(ctx, allow[i]) });
        }
        scored.sort(function (a, b) { return b.v - a.v; });

        // 3) Epsilon: lech xuong mot trong hai nuoc ke sau, khong bao gio ra
        // ngoai top 3. Chon bua trong ca danh sach thi ra nuoc khong nguoi nao
        // danh, nhin la biet may hong chu khong phai may kem.
        if (scored.length > 1 && rng && cfg.eps > 0 && rng.next() < cfg.eps) {
            var k = Math.min(3, scored.length);
            return scored[1 + rng.int(k - 1)].c;
        }
        return scored[0].c;
    },

    _ctx: function (state, seat, cfg, opts, legal) {
        var tr = state.trick;
        var hand = state.hands[seat];
        var i;

        var ctx = {
            state: state,
            seat: seat,
            cfg: cfg,
            hand: hand,
            n: TrickKit.countSuits(hand),
            lead: (tr.length === 0),
            isLast: (tr.length === 3),
            firstTrick: (state.trickNo === 0),
            ledSuit: tr.length ? ((tr[0].card / 13) | 0) : -1,
            bestCard: -1,
            bestSeat: -1,
            trickPts: 0,
            haveQS: (hand.indexOf(HeartsState.QUEEN_SPADES) >= 0),
            qsOut: !!state.ledger.seen[HeartsState.QUEEN_SPADES],
            moon: !!opts.moon,
            stopSeat: -1,
            spadeDanger: false,
            hasCleanLegal: false
        };

        if (tr.length) {
            var w = TrickKit.trickWinner(tr, TrickKit.NO_TRUMP);
            ctx.bestSeat = w;
            for (i = 0; i < tr.length; i++) {
                ctx.trickPts += HeartsState.pointsOf(tr[i].card);
                if (tr[i].seat === w) ctx.bestCard = tr[i].card;
            }
        }

        // A♠ / K♠ con nam dau do ngoai tay minh -> cam Q♠ thi dung dan bich.
        var ak = [HeartsState.SUIT_SPADE * 13 + 0, HeartsState.SUIT_SPADE * 13 + 12];
        for (i = 0; i < 2; i++) {
            if (!state.ledger.seen[ak[i]] && hand.indexOf(ak[i]) < 0) ctx.spadeDanger = true;
        }

        for (i = 0; i < legal.length; i++) {
            if (HeartsState.pointsOf(legal[i]) === 0) { ctx.hasCleanLegal = true; break; }
        }

        if (cfg.stopMoon) ctx.stopSeat = HeartsAI.moonThreat(state, seat);

        return ctx;
    },

    /** La `c` co an duoc vong dang do khong. Luc dan thi chua biet -> false. */
    _wouldWin: function (ctx, c) {
        if (ctx.lead) return false;
        if (((c / 13) | 0) !== ctx.ledSuit) return false;
        return TrickKit.power(c) > TrickKit.power(ctx.bestCard);
    },

    /** Bon nuoc CAM cua §9.2. Ap cho CA BA muc do kho. */
    _forbidden: function (ctx, c) {
        // 1. Xa Q♠ vao vong ma minh CHAC CHAN an. "Chac chan" = minh danh cuoi
        //    cung va la nay dang an — chua ai danh sau nua de vuot len duoc.
        if (c === HeartsState.QUEEN_SPADES && ctx.isLast && HeartsAI._wouldWin(ctx, c)) return true;

        // 2. La diem o vong dau khi con la thuong hop le.
        if (ctx.firstTrick && ctx.hasCleanLegal && HeartsState.pointsOf(c) > 0) return true;

        // 3. Dan co khi chua pha (legalMoves da chan; chan lan hai).
        if (ctx.lead && !ctx.state.heartsBroken &&
            ((c / 13) | 0) === HeartsState.SUIT_HEART &&
            ctx.n[HeartsState.SUIT_HEART] < ctx.hand.length) return true;

        // 4. Dan vong dau ma khong phai 2♣ trong khi dang cam 2♣.
        if (ctx.firstTrick && ctx.lead &&
            ctx.hand.indexOf(HeartsState.TWO_CLUBS) >= 0 && c !== HeartsState.TWO_CLUBS) return true;

        return false;
    },

    _score: function (ctx, c) {
        if (ctx.lead) return HeartsAI._scoreLead(ctx, c);
        if (((c / 13) | 0) === ctx.ledSuit) return HeartsAI._scoreFollow(ctx, c);
        return HeartsAI._scoreDiscard(ctx, c);
    },

    /** §3.2 uu tien 1: dan la thap nhat cua chat NGAN nhat con song. */
    _scoreLead: function (ctx, c) {
        var st = ctx.state, cfg = ctx.cfg;
        var suit = (c / 13) | 0;
        var p = TrickKit.power(c);
        var v = 0;

        if (ctx.moon) {
            // Dang ban trang: dan la manh nhat con song, phai an bang duoc.
            v = p * 4;
            if (TrickKit.isTopRemaining(st.ledger, ctx.hand, c)) v += 120;
            return v;
        }

        if (cfg.prio < 5) {
            // EASY: dan la thap nhat trong tay, het. Khong nhin do dai chat,
            // khong biet la nay dang la la manh nhat con song, khong biet dan
            // bich la tu chuoc Q♠. Dan thap la ban nang cua nguoi moi va no dung
            // du de khong buon cuoi, sai du de thua.
            v = (14 - p) * 5;
            if (suit === HeartsState.SUIT_HEART) v -= 25;
            return v;
        }

        v += (14 - p) * 5;                      // cang thap cang tot
        v += (13 - ctx.n[suit]) * 7;            // chat cang ngan cang nen thoat som

        // Dan mot la chac an la tu chuoc ca vong ve minh — nguoi ta xa gi vao thi
        // minh chiu het.
        if (TrickKit.isTopRemaining(st.ledger, ctx.hand, c)) v -= 55;

        // Dan co la moi ba nguoi kia xa co vao. Nhung khi co DA PHA thi dan mot
        // la co THAP lai gan nhu an toan (minh chac chan khong an vong do) va
        // rut duoc mot la co ra khoi tay — nen phat nhe han nhieu.
        if (suit === HeartsState.SUIT_HEART) v -= (st.heartsBroken ? 10 : 25);

        if (suit === HeartsState.SUIT_SPADE) {
            if (ctx.haveQS) {
                // Con A♠/K♠ ngoai kia ma minh dan bich la tu di ra cho no dam.
                if (ctx.spadeDanger) v -= 70;
            } else if (!ctx.qsOut) {
                // §3.2 uu tien 2: MOI Q♠ ra bang bich thap.
                if (cfg.digQueen && p < 11) v += 45;
                else if (p >= 11) v -= 65;      // A♠/K♠ dan ra la an tron Q♠
            }
        }

        // HARD: chat ma nhieu ghe da trong thi dan vao do la mo cua cho ho xa
        // diem. Suy tu `voids`, tuc chi tu nhung gi ai cung thay.
        if (cfg.infer) {
            var voidN = 0, s;
            for (s = 0; s < 4; s++) if (s !== ctx.seat && st.voids[s][suit]) voidN++;
            v -= voidN * 30;

            // Con cang nhieu la to hon la nay ngoai kia thi dan no cang an toan.
            // Day la ca cau tra loi cua mot cay tim kiem, lay bang mot vong lap
            // 13 buoc: khong can biet AI cam, chi can biet CON.
            v += Math.min(TrickKit.higherOutstanding(st.ledger, ctx.hand, c), 5) * 11;
        }

        return v;
    },

    _scoreFollow: function (ctx, c) {
        var p = TrickKit.power(c);
        var pc = HeartsState.pointsOf(c);
        var winsNow = (p > TrickKit.power(ctx.bestCard));

        if (ctx.moon) {
            // Ban trang: an bang moi gia. Khong an duoc thi giu la to lai.
            return winsNow ? (300 + p) : p;
        }

        if (ctx.stopSeat >= 0) {
            // §3.3 CHAN BAN TRANG. Chi can cuop MOT diem la ke kia hong ca van,
            // nen doi tuong an vong dat len tren viec tu giu sach.
            if (winsNow && (ctx.trickPts > 0 || ctx.isLast)) return 400 + p;
            if (winsNow) return 200 + p;
            // Khong an duoc thi TUYET DOI khong nem them diem vao vong ma ke kia
            // dang an — do la dang khong cho no.
            return 50 - p - ((ctx.bestSeat === ctx.stopSeat) ? pc * 40 : 0);
        }

        if (ctx.cfg.prio < 5) {
            // EASY (§9.3): vong sach thi de la cao de an, vong ban thi rut la
            // thap. Khong biet "cao nhat ma van duoi la dang thang" nen no om
            // rat nhieu vong khong can om — dung cai loi cua nguoi moi.
            return (ctx.trickPts > 0) ? (60 - p) : p;
        }

        // §3.2 uu tien 3: danh CUOI CUNG ma vong con SACH -> an luon bang la cao
        // nhat. Vua khong mat diem vua tong duoc mot la nguy hiem ra khoi tay.
        if (ctx.isLast && ctx.trickPts === 0) {
            if (winsNow) {
                // ... tru khi la cao nhat cua minh CHINH LA la diem: an vong sach
                // bang Q♠ la tu tay minh cong 13 diem cho minh.
                return (pc > 0) ? (-100 - pc * 10) : (200 + p);
            }
            return 60 + p + pc * 6;
        }

        // §3.2 uu tien 4: la CAO NHAT ma van duoi la dang thang. Chui duoi duoc
        // thi xa luon la diem cang tot — minh khong an vong nay.
        if (!winsNow) return 120 + p + pc * 6;

        // Buoc phai vuot len: an bang la THAP nhat, va dung an bang la diem.
        return 20 - p - ctx.trickPts * 3 - pc * 20;
    },

    /** Xa bai (trong chat dan). Khong the an vong nen day la co hoi don tay. */
    _scoreDiscard: function (ctx, c) {
        var suit = (c / 13) | 0;
        var p = TrickKit.power(c);
        var pc = HeartsState.pointsOf(c);

        if (ctx.moon) {
            // Ban trang: giu bang duoc moi la diem va moi la manh.
            return (pc > 0) ? (-200 - pc) : (60 - p);
        }

        // Chan ban trang: dua diem cho dung ke dang ban la giup no ve dich.
        if (ctx.stopSeat >= 0 && pc > 0 && ctx.bestSeat === ctx.stopSeat) return -300 - pc * 10;

        // §3.2 uu tien 5, dung thu tu nay: Q♠ -> A♠/K♠ -> co cao -> la cao cua
        // chat ngan. Xa thi khong bao gio an vong nen Q♠ o day luon an toan.
        if (c === HeartsState.QUEEN_SPADES) return 320;

        if (ctx.cfg.prio < 5) {
            // EASY: vut la RAC (thap, chat thuong) va GIU la to lai — "de danh
            // sau con an duoc vong". Day la loi kinh dien cua nguoi moi va no tu
            // phat rat dung: cuoi van tay chi con A♥ K♥ voi A♠, an tron.
            return (pc > 0) ? (-50 - pc) : (60 - p);
        }
        if (suit === HeartsState.SUIT_SPADE && p >= 12 && !ctx.haveQS) return 240 + p;
        if (suit === HeartsState.SUIT_SPADE && p >= 12) return 150 + p;
        if (suit === HeartsState.SUIT_HEART) return 120 + p * 4;

        // La cao cua chat NGAN truoc. Trong so cua `p` de cao han §3.1 mot chut:
        // moi la to vut di la mot vong ve sau minh khong bi ep phai an.
        var v = (13 - ctx.n[suit]) * 5 + p * 6;

        // HARD: chat con DUNG MOT la thi vut not cho TRONG HAN. Trong mot chat la
        // tu do xa Q♠/co bat cu luc nao — dat hon nhieu so voi viec giu lai mot la
        // le de "con cai ma theo chat".
        if (ctx.cfg.infer && ctx.n[suit] === 1) v += 55;

        return v;
    }
};

/* ── vo boc mot ghe may ────────────────────────────────────────────────── */

/**
 * Giu HAI thu ma `HeartsAI` (thuan ham) khong giu duoc:
 *   1. rng rieng — hai ghe cung muc do kho khong duoc lech nhau y het.
 *   2. co "dang ban trang" cua van nay — quyet dinh mot lan luc vao van, va HUY
 *      NGAY khi de lot mot la diem sang ghe khac (§9.4b). Thieu cho huy nay thi
 *      bot dam dau ban tiep den het van va an du 25 diem.
 */
var HeartsBot = function (seat, level, opts) {
    this.seat = seat;
    this.level = level | 0;
    this.opts = opts || {};
    this.rng = new CardRng(((seat + 1) * 0x9E3779B1) ^ ((this.opts.seed | 0) + seat));

    this._moon = false;
    this._moonHand = -1;
    this._moonTried = false;    // cho bo mo phong dem so lan DINH ban
};

HeartsBot.prototype.pass = function (state) {
    return HeartsAI.choosePass(state, this.seat, this.level, this.rng);
};

HeartsBot.prototype.pick = function (state) {
    this._syncMoon(state);
    return HeartsAI.chooseCard(state, this.seat, this.level, this.rng, { moon: this._moon });
};

HeartsBot.prototype._syncMoon = function (state) {
    var cfg = HeartsAI.cfg(this.level);
    if (!cfg.shootMoon) { this._moon = false; this._moonTried = false; return; }

    var s;

    if (this._moonHand !== state.handNo) {
        // Danh gia tay bai DUNG MOT LAN, o nuoc dau tien cua van (luc do tay con
        // du 13 la va da chuyen bai xong). Danh gia lai moi nuoc thi cang danh
        // tay cang gon va bot doi y lung tung giua van.
        this._moonHand = state.handNo;
        this._moon = HeartsAI.wantShootMoon(state.hands[this.seat]);
        this._moonTried = this._moon;
    }

    if (!this._moon) {
        // Duong ban trang THU HAI, va la duong hay an trong thuc te: khong tinh
        // truoc, ma giua van chot thay moi diem da ra deu dang o cho minh.
        if (state.trickNo >= 3) {
            var mine = state.pointsTaken(this.seat), tot = 0;
            for (s = 0; s < 4; s++) tot += state.pointsTaken(s);
            if (mine > 0 && mine === tot && HeartsAI.canFinishMoon(state, this.seat)) {
                this._moon = true;
                this._moonTried = true;
            }
        }
        if (!this._moon) return;
    }

    // HUY NGAY khi de lot mot diem sang ghe khac (§9.4b). Thieu cho huy nay thi
    // bot dam dau ban tiep den het van va om du 25 diem.
    for (s = 0; s < 4; s++) {
        if (s === this.seat) continue;
        if (state.pointsTaken(s) > 0) { this._moon = false; return; }
    }
};

// Cho tools/hearts-sim.js require() thang duoi node.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HeartsAI: HeartsAI, HeartsBot: HeartsBot };
}
