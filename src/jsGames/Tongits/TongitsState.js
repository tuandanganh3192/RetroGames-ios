/**
 * Tongits - TongitsState.js - tang luat thuan.
 *
 * KHONG cham `cc`. Khong ve, khong hoat canh, khong doc ho so. Vao la mot nuoc
 * di, ra la mot su kien. `tools/tongits-sim.js` nap dung file nay duoi node, nen
 * game va bo mo phong chay MOT bo luat - khong co ban sao thu hai.
 *
 * -- CACH DOC FILE NAY -------------------------------------------------------
 *
 * Ba cai bay rieng cua Tongits, doc truoc khi sua bat cu dong nao:
 *
 * 1. LAY LA BAI LA MOT NUOC NGUYEN KHOI. Luat noi lay la bai chi hop le khi ha
 *    duoc bo dung la do NGAY trong luot (07 §1.3). Neu tach thanh hai nuoc
 *    "boc bai" roi "ha bo", se ton tai mot trang thai o giua ma nguoi choi cam
 *    la bai trong tay va chua ha - ma tu trang thai do co the thoat ra bang
 *    cach bo dai (dong app, quay man hinh). Nen `DRAW_DISCARD` mang luon ca bo
 *    trong nuoc di: `{t:'DRAW_DISCARD', cards:[...]}`.
 *
 * 2. SAPAW KHOA CHU BO DUNG MOT VONG. No DAT `sapawed[chu bo] = true`; khoa do
 *    tu het o `_endTurn` cua CHINH chu bo (ho choi het luot cua minh trong trang
 *    thai bi khoa). 15/09 (anh chot lai): sapaw KHONG con xoa khoa cua nguoi di
 *    nuoc - ban cu xoa `sapawed[nguoi di]` nen gui bai vao bo CUA CHINH MINH
 *    cung tu coi duoc khoa, ai con mot la thua cung thoat. Bo luon viec xoa khoa
 *    o `_endTurn` thi nguoc lai: bi de mot lan la cam tieng ca van.
 *    17/09 (anh chot): GUI VAO BO CUA AI THI NGUOI DO BI KHOA - KHONG tru chu bo
 *    tu gui. Tu gui thi khoa sinh ra ngay trong luot cua nguoi bi khoa nen phai
 *    co `sapawHold` giu no qua mot lan xoa.
 *
 * 3. CHAY (burned) CHI XOA DUOC BANG CACH HA BO, KHONG PHAI BANG SAPAW. `hasMeld`
 *    chi bat o MELD va DRAW_DISCARD. Sapaw xa duoc bai nhung khong cuu duoc khoi
 *    tra gap doi - do la ly do ton tai cua `SAPAW_MIN` ben bot.
 *
 * -- BAT BIEN -----------------------------------------------------------------
 *
 * Tong `gold` cua ba ghe luon bang 0, va `result.delta` cua moi van cung cong
 * lai bang 0: tien chi chuyen tu ghe nay sang ghe kia. Rieng ghe 0 tra bang coin
 * that nen `_pay()` cat theo `coins0`; bot khong bi cat.
 */

var TongitsState = function (seed, opts) {
    opts = opts || {};

    this.seed = seed >>> 0;
    this.rng  = new CardRng(this.seed);

    // Chep TUNG KHOA chu khong gan ca object: ho so cu luu tu ban truoc co the
    // thieu luat moi them, ma `rules.tieFavorsChallenged === undefined` thi phep
    // xu hoa fight im lang doi ben thang.
    this.rules = {};
    var k;
    for (k in TongitsDefs.RULES) this.rules[k] = TongitsDefs.RULES[k];
    if (opts.rules) {
        for (k in opts.rules) {
            if (this.rules[k] !== undefined) this.rules[k] = opts.rules[k];
        }
    }
    // Xem TongitsDefs.ACE_HIGH_LOCKED - dinh nghia run nam trong GinMeld, dung
    // chung voi Gin Rummy va Tonk.
    if (TongitsDefs.ACE_HIGH_LOCKED) this.rules.aceHighRun = false;

    this.n          = TongitsDefs.PLAYERS;       // luon 3
    this.stake      = opts.stake || TongitsDefs.STAKE_DEFAULT;
    this.matchHands = opts.matchHands || TongitsDefs.MATCH_HANDS;

    /*
     * GOLD: cong tru cua tung ghe TRONG TRAN, bat dau tu 0 va am duoc (21/09,
     * cung mo hinh voi Tonk - xem TonkState). Truoc do moi ghe duoc phat 1000
     * "chip" ao roi ghe 0 bi ghi de bang coin that, va thang tran so bang tong
     * chip - ai cam hon 1000 coin la vo dich tu luc chia bai dau.
     */
    this.gold = [];
    for (var i = 0; i < this.n; i++) this.gold.push(0);
    // Coin THAT dang co cua ghe 0 - chi de CAT khoan phai tra (xem `_pay`).
    this.coins0 = opts.coins0 | 0;

    this.dealer = (opts.dealer === undefined) ? 0 : (opts.dealer % this.n);
    this.handNo = 0;

    this.hands   = [];
    this.melds   = [];
    this.stock   = [];
    this.discard = [];
    this.turn    = this.dealer;
    this.phase   = 'OVER';
    this.firstTurn = true;
    this.turns   = 0;

    this.sapawed = [false, false, false];
    this.sapawMeld = [-1, -1, -1];
    this.sapawCard = [-1, -1, -1];
    // 14/09: bo nao (chi so trong melds) va la nao vua bi gui de KHOA fight -
    // bang chi ve dau khoa o DUNG bo do, la gui do sang mau toi khi het khoa.
    this.sapawMeld = [-1, -1, -1];
    this.sapawCard = [-1, -1, -1];
    this.sapawCards = [[], [], []];   // 14/09: MOI la bi gui trong luot khoa (to do ca)
    // 17/09: ghe vua TU gui bai vao bo cua chinh no - khoa cua no phai song qua
    // `_endTurn` cua chinh luot nay, xem ghi chu o nuoc SAPAW.
    this.sapawHold = [false, false, false];
    this.hasMeld = [false, false, false];
    this.folded  = [false, false, false];

    this.played      = [];
    this.drewDiscard = [];
    this.fight       = null;
    this.result      = null;
};

/* =========================================================================
 * 1. CHIA BAI
 * ========================================================================= */

/**
 * Van moi. 13 la cho nha chia, 12 cho hai nguoi kia, noc con 15 (07 §1.1).
 *
 * Chia theo dung vong that (bat dau tu ben trai nha chia) chu khong cat ba doan
 * lien tiep cua bo bai da xao. Voi mot RNG co hat thi hai cach deu "ngau nhien"
 * nhu nhau, nhung chia dung vong lam hoat canh chia bai o TongitsTable khop voi
 * thu tu la trong state - khong phai giai lai o tang giao dien.
 */
TongitsState.prototype.newHand = function () {
    GinMeld.resetMemo();

    var deck = this.rng.deck();
    var i;

    this.hands = [];
    for (i = 0; i < this.n; i++) this.hands.push([]);

    var counts = [];
    for (i = 0; i < this.n; i++) {
        counts.push(i === this.dealer ? TongitsDefs.DEAL_DEALER : TongitsDefs.DEAL_OTHER);
    }

    var p = 0, seat = (this.dealer + 1) % this.n, left = 0;
    for (i = 0; i < this.n; i++) left += counts[i];
    while (left > 0) {
        if (this.hands[seat].length < counts[seat]) {
            this.hands[seat].push(deck[p++]);
            left--;
        }
        seat = (seat + 1) % this.n;
    }

    this.stock   = deck.slice(p);
    this.discard = [];
    this.melds   = [];

    this.sapawed = [false, false, false];
    // 15/09 (anh soi): ba dong nay TRUOC DAY KHONG duoc xoa o dau van moi, nen
    // dau BLOCKED va nhung la to do cua van cu song sang van sau - nhin nhu
    // "gui bai vao bo cua minh cung bi khoa fight".
    this.sapawMeld  = [-1, -1, -1];
    this.sapawCard  = [-1, -1, -1];
    this.sapawCards = [[], [], []];
    this.sapawHold  = [false, false, false];
    this.hasMeld = [false, false, false];
    this.folded  = [false, false, false];

    this.played      = [];
    this.drewDiscard = [];
    this.fight       = null;
    this.result      = null;

    this.turns     = 0;
    this.handNo++;
    // Nha chia di truoc VA khong boc o luot dau - do la ly do nha chia duoc them
    // mot la (07 §1.1). Khong co la bo dau van.
    this.turn      = this.dealer;
    this.firstTurn = true;
    this.phase     = 'ACTION';

    for (i = 0; i < this.n; i++) this.hands[i].sort(function (a, b) { return a - b; });
    // 03/11/2026: BISAKLAT xet NGAY sau khi chia, truoc nuoc dau tien.
    if (this.rules.bisaklat) this.checkBisaklat();
    return this;
};

/**
 * BISAKLAT (03/11/2026, anh chot phuong an 1): tay VUA CHIA RA da xep HET
 * thanh bo (set / run, khong con la le nao) -> thang ngay, chua ai kip di nuoc
 * nao. Tagalog "bisaklat" = phoi ra giua troi: bai bay het ra ban. Tongits
 * ZingPlay goi do la "an instant win with all good luck"; luat dan gian
 * (Wikipedia "Spread") noi dau van ai xep duoc het bai thanh bo la thang luon.
 *
 * Nha chia (13 la) phai thanh bo CA 13 LA. Truong hop 12 la thanh bo + 1 la le
 * GIU NGUYEN luat cu: nha chia di truoc va khong boc, nen o nuoc dau ha 12 la
 * roi bo la le xuong la TONGITS (x tongitsMul) - khong doi luat dang co. Nho
 * vay ca ba ghe co co hoi ngang nhau: ~1/133.000 (12 la) vs ~1/143.000 (13 la);
 * neu tinh ca 12+1 thi nha chia gap ~13 lan nguoi khac (~1/11.000).
 *
 * Hai nguoi cung Bisaklat (gan nhu khong the, ~1e-10): xet tu nha chia theo
 * vong - dung thu tu di bai. GinMeld.best co tran so nut: tran thi co the BO
 * SOT mot Bisaklat, khong bao gio bao nham.
 * Tra ve ghe thang, -1 neu khong ai.
 */
TongitsState.prototype.checkBisaklat = function () {
    if (this.phase === 'OVER') return -1;
    for (var k = 0; k < this.n; k++) {
        var seat = (this.dealer + k) % this.n;
        var h = this.hands[seat];
        if (h && h.length && GinMeld.best(h).deadwood === 0) {
            this._finishBisaklat(seat);
            return seat;
        }
    }
    return -1;
};

/** Dung lai co tu bai da co san - bo mo phong go tay bai roi goi ham nay. */
TongitsState.prototype._syncFlags = function () {
    for (var i = 0; i < this.n; i++) this.hasMeld[i] = false;
    for (var m = 0; m < this.melds.length; m++) {
        var o = this.melds[m].owner;
        if (o >= 0 && o < this.n) this.hasMeld[o] = true;
    }
};

/* =========================================================================
 * 2. HAI HAM CONG (07 §2) - viet dung nguyen van tai lieu
 * ========================================================================= */

TongitsState.prototype.canFight = function (seat) {
    return this.hasMeld[seat]
        && !(this.rules.sapawBlocksFight && this.sapawed[seat])
        && !this.folded[seat];
};

/**
 * Quyen NHAN mot loi ho fight (CHALLENGE) - 15/09 (anh chot): KHAC voi quyen
 * HO. Bi gui bai (sapaw) chi khoa quyen HO cua minh, khong khoa quyen nhan:
 * nguoi khac ho thi minh van duoc so bai neu da co bo ha xuong.
 */
TongitsState.prototype.canChallenge = function (seat) {
    return this.hasMeld[seat] && !this.folded[seat];
};

/** Lay la bai CHI hop le neu tao duoc bo ha ra ngay trong luot nay. */
TongitsState.prototype.canDrawDiscard = function (seat) {
    var c = this.discard[this.discard.length - 1];
    if (c === undefined) return false;
    return this.findMeldUsing(this.hands[seat], c) !== null;
};

/**
 * Bo dau tien lam duoc tu `hand` + `c` va co chua `c`, hoac null.
 *
 * Dung `CardAI.allMelds` chu khong tu duyet: dinh nghia "bo" (set 3-4 la, run
 * 3+ la cung chat lien tiep, A thap) nam o MOT cho duy nhat trong ca sau game
 * bai. Viet lai o day la som muon cung lech - Tongits se nhan mot run Q-K-A ma
 * Gin Rummy tu choi, tren cung mot van bai.
 */
TongitsState.prototype.findMeldUsing = function (hand, c) {
    var all = this.findMeldsUsing(hand, c);
    return all.length ? all[0] : null;
};

/** Moi bo lam duoc tu `hand` + `c` va co chua `c`. Da khu trung. */
TongitsState.prototype.findMeldsUsing = function (hand, c) {
    if (c === undefined || c === null) return [];
    var full = hand.slice();
    full.push(c);
    full.sort(function (a, b) { return a - b; });

    var all = CardAI.allMelds(full), out = [], seen = {};
    for (var i = 0; i < all.length; i++) {
        var m = all[i];
        if (m.indexOf(c) < 0) continue;
        var key = m.slice().sort(function (a, b) { return a - b; }).join(',');
        if (seen[key]) continue;
        seen[key] = 1;
        out.push(m.slice());
    }
    // Bo dai truoc: ha bo 4 la xa duoc nhieu hon, va bot gan nhu luon muon no.
    out.sort(function (a, b) { return b.length - a.length; });
    return out;
};

/**
 * Diem phat: tong diem cac LA LE tren tay - bo (set/run, ke ca bo dac biet)
 * con giu tren tay KHONG tinh diem (anh chot 14/09). Tay trong = 0 (07 §1.7).
 * GinMeld.best chon cach tach bo cho diem le thap nhat.
 */
TongitsState.prototype.handPoints = function (seat) {
    var h = this.hands[seat];
    if (!h.length) return 0;
    return GinMeld.best(h).deadwood;
};

/** Cháy = het van ma chua ha duoc bo nao (07 §1.5). */
TongitsState.prototype.isBurned = function (seat) {
    if (this.hasMeld[seat]) return false;
    // Bo DAC BIET giu tren tay (tu quy, hay day 5+ la cung chat) cung tinh la
    // "co bo" - khong bi chay (anh chot 11/09).
    return !TongitsState.hasSpecial(this.hands[seat]);
};

/** Tren tay co tu quy (4 la cung bac) hoac day >= 5 la lien tiep cung chat? */
TongitsState.hasSpecial = function (hand) {
    return TongitsState.specialMelds(hand).length > 0;
};

/**
 * Cac bo DAC BIET tren tay (anh chot 11/09 + 04/11/2026): tu quy (4 la cung bac) va day >= 5 la LIEN TIEP cung chat
 * (A thap, khong vong qua K) - lay DAY DAI NHAT (2..K ro = mot bo 12 la). Tra [{ kind: 'SET' | 'RUN', cards }].
 *
 * MOT nguon su that: luat mien CHAY (`isBurned` qua `hasSpecial`), nhan SPECIAL tren tay va tu xep (TongitsTable) cung
 * doc tu day - truoc 04/11 nhan tinh theo cach xep tren tay con luat tinh tren bai tho, xep vo day la mat nhan ma van
 * duoc mien chay.
 */
TongitsState.specialMelds = function (hand) {
    var out = [], byRank = [], bySuit = [[], [], [], []], i, r, s;
    for (i = 0; i < 13; i++) byRank.push([]);
    for (i = 0; i < hand.length; i++) {
        byRank[hand[i] % 13].push(hand[i]);
        bySuit[(hand[i] / 13) | 0].push(hand[i]);
    }
    for (r = 0; r < 13; r++) if (byRank[r].length >= 4) out.push({ kind: 'SET', cards: byRank[r].slice() });
    for (s = 0; s < 4; s++) {
        var cs = bySuit[s].sort(function (a, b) { return (a % 13) - (b % 13); }), run = [];
        for (i = 0; i <= cs.length; i++) {
            if (i < cs.length && run.length && cs[i] % 13 === (run[run.length - 1] % 13) + 1) { run.push(cs[i]); continue; }
            if (run.length >= 5) out.push({ kind: 'RUN', cards: run.slice() });
            run = (i < cs.length) ? [cs[i]] : [];
        }
    }
    return out;
};

/**
 * NUT TONGITS! - luat v7 (anh chot 05/11/2026: "toi muon chi khi co 1 la le (gui dc hoac discard duoc) thi moi hien
 * tongits, truong hop 2 la tro len ... thi cu cho user choi binh thuong, den khi user chi con 1 la le du dieu kien thi
 * moi hien tongits ... de tranh viec user co the gui nhieu la thi action se rat dai ma user ko can suy nghi gi").
 *
 * Ghe `seat` o pha ACTION, luot minh: tay chia duoc thanh cac bo MELD + TOI DA MOT la le (cach chia IT la le nhat)?
 *   - 0 la le: ha het cac bo -> TONGITS;
 *   - 1 la le: ha het cac bo, roi la le GUI (SAPAW) duoc vao bo tren ban thi gui (uu tien bo NGUOI KHAC; chi khi duoc
 *     sapaw: rules.sapawBeforeMeld, da ha bo, hoac vua ha trong chuoi), khong thi BO (DISCARD) -> TONGITS.
 *   - >= 2 la le: null (khong hien) - ke ca khi gui duoc het; nguoi choi tu gui / ha, con dung 1 la le thi nut hien.
 * Ham doc thuan (khong doi state). Tra { moves: [MELD..., SAPAW | DISCARD], melds, saps, own, discard } hoac null.
 * Run cung chat noi nhau gop lai (TongitsState.joinRuns: 2..K ro = MOT bo 12 la), bo dai ha truoc.
 */
TongitsState.prototype.goOutPlan = function (seat) {
    if (this.phase !== 'ACTION' || seat !== this.turn || !this.hands[seat] || !this.hands[seat].length) return null;
    return TongitsState.goOutSolve(this.hands[seat], this.melds,
                                   !!(this.rules.sapawBeforeMeld || this.hasMeld[seat]), seat);
};

/** Ban thuan cua goOutPlan: tay, bo tren ban [{ owner, cards }], co duoc sapaw ngay khong, ghe. */
TongitsState.goOutSolve = function (hand0, table, canSap0, seat) {
    var num = function (a, b) { return a - b; };
    var hand = hand0.slice().sort(num), n = hand.length, i, j;
    if (!n || n > 30) return null;
    var pos = {};
    for (i = 0; i < n; i++) pos[hand[i]] = i;
    // bo ung vien (CardAI.allMelds - cung nguon voi legalMoves), khong trung, mat na chi so
    var raw = CardAI.allMelds(hand), cand = [], seen = {};
    for (i = 0; i < raw.length; i++) {
        var cs = raw[i].slice().sort(num), key = cs.join(',');
        if (seen[key]) continue;
        seen[key] = 1;
        var mask = 0;
        for (j = 0; j < cs.length; j++) mask |= (1 << pos[cs[j]]);
        cand.push({ cards: cs, mask: mask });
    }
    var byCard = [];
    for (i = 0; i < n; i++) {
        byCard.push([]);
        for (j = 0; j < cand.length; j++) if (cand[j].mask & (1 << i)) byCard[i].push(cand[j]);
        byCard[i].sort(function (a, b) { return b.cards.length - a.cards.length; });
    }
    // la le cuoi: gui vao bo tren ban (NGUOI KHAC truoc), khong thi bo
    var finish = function (c, canSap) {
        var mine = -1, k;
        if (canSap) {
            for (k = 0; k < table.length; k++) {
                if (!GinMeld.canExtend(table[k].cards, c)) continue;
                if (table[k].owner !== seat) return { sap: k, own: 0 };
                if (mine < 0) mine = k;
            }
        }
        return (mine >= 0) ? { sap: mine, own: 1 } : { sap: -1, own: 0 };
    };
    var best = null, bestS = 1e9, nodes = 0;
    var leaf = function (chosen, loose) {
        var ms = TongitsState.joinRuns(chosen.map(function (m) { return m.cards.slice(); }));
        ms.sort(function (a, b) { return (b.length - a.length) || (a[0] - b[0]); });
        var p = { melds: ms, loose: loose.length ? loose[0] : -1, sap: -1, own: 0 };
        if (loose.length) {
            var f = finish(loose[0], canSap0 || ms.length > 0);
            p.sap = f.sap; p.own = f.own;
        }
        // it la le nhat > la le gui vao bo nguoi khac > gui vao bo minh > bo > it bo
        var sc = (loose.length ? 1000 : 0) + (loose.length ? (p.sap < 0 ? 200 : p.own * 100) : 0) + ms.length;
        if (sc < bestS) { bestS = sc; best = p; }
    };
    var dfs = function (i, used, chosen, loose) {
        if (++nodes > 40000) return;
        if (best && bestS < 1000) return;                 // da co cach khong la le nao - dung (bo dai thu truoc)
        while (i < n && ((used >> i) & 1)) i++;
        if (i >= n) { leaf(chosen, loose); return; }
        var list = byCard[i];
        for (var k = 0; k < list.length; k++) {
            if (list[k].mask & used) continue;
            chosen.push(list[k]);
            dfs(i + 1, used | list[k].mask, chosen, loose);
            chosen.pop();
        }
        if (loose.length) return;                         // TOI DA mot la le
        loose.push(hand[i]);
        dfs(i + 1, used | (1 << i), chosen, loose);
        loose.pop();
    };
    dfs(0, 0, [], []);
    if (!best) return null;

    var moves = [];
    for (i = 0; i < best.melds.length; i++) moves.push({ t: 'MELD', cards: best.melds[i].slice() });
    if (best.loose >= 0) moves.push(best.sap >= 0 ? { t: 'SAPAW', c: best.loose, m: best.sap } : { t: 'DISCARD', c: best.loose });
    return { moves: moves, melds: best.melds.length, saps: best.sap >= 0 ? 1 : 0, own: best.own,
             discard: (best.loose >= 0 && best.sap < 0) ? best.loose : -1 };
};

/**
 * Gop cac RUN cung chat NOI TIEP nhau (2-3-4 + 5-6-7 = 2..7) - tu xep va nut TONGITS! khong cat day dai 3-3-3
 * (anh chot 04/11/2026: 2..K ro = MOT nhom 12 la). Nhan [[id...]...], tra mang moi; set giu nguyen.
 */
TongitsState.joinRuns = function (groups) {
    var gs = groups.map(function (g) { return g.slice(); }), moved = true, a, b;
    var lo = function (g) { var m = 99; for (var q = 0; q < g.length; q++) m = Math.min(m, g[q] % 13); return m; };
    var hi = function (g) { var m = -1; for (var q = 0; q < g.length; q++) m = Math.max(m, g[q] % 13); return m; };
    while (moved) {
        moved = false;
        for (a = 0; a < gs.length && !moved; a++) {
            if (!GinMeld.isRun(gs[a])) continue;
            for (b = 0; b < gs.length; b++) {
                if (a === b || !GinMeld.isRun(gs[b])) continue;
                if (((gs[a][0] / 13) | 0) !== ((gs[b][0] / 13) | 0)) continue;
                if (hi(gs[a]) + 1 !== lo(gs[b])) continue;
                gs[a] = gs[a].concat(gs[b]).sort(function (x, y) { return (x % 13) - (y % 13); });
                gs.splice(b, 1);
                moved = true;
                break;
            }
        }
    }
    return gs;
};

TongitsState.prototype.isHandOver  = function () { return this.phase === 'OVER'; };
TongitsState.prototype.isMatchOver = function () {
    if (this.phase !== 'OVER') return false;
    // Tran ket DUY NHAT khi het so van: gold am duoc, nguoi choi het coin thi
    // bi chan o cua vao van sau (`_tgBroke`), khong phai giua bang tong ket.
    return this.handNo >= this.matchHands;
};

/* =========================================================================
 * 3. LIET KE NUOC DI
 * ========================================================================= */

/**
 * Moi nuoc hop le cua `seat` o trang thai hien tai.
 *
 * Bat bien quan trong: o pha ACTION danh sach nay KHONG BAO GIO RONG - luon con
 * it nhat mot nuoc DISCARD (tay o ACTION luon con >= 1 la, vi tay rong da ket
 * van ngay o nuoc truoc). Bot khong phai xu ly truong hop "khong co gi de di".
 */
TongitsState.prototype.legalMoves = function (seat) {
    var out = [], i, j;
    if (this.phase === 'OVER') return out;
    if (seat !== this.turn) return out;

    if (this.phase === 'DRAW') {
        // Ho FIGHT chi TRUOC KHI BOC (anh chot 11/09): boc roi la het quyen
        // trong luot nay.
        if (this.canFight(seat)) out.push({ t: 'FIGHT' });
        if (this.stock.length > 0) out.push({ t: 'DRAW_STOCK' });
        var up = this.discard[this.discard.length - 1];
        if (up !== undefined) {
            var melds = this.findMeldsUsing(this.hands[seat], up);
            for (i = 0; i < melds.length; i++) {
                out.push({ t: 'DRAW_DISCARD', c: up, cards: melds[i] });
            }
        }
        return out;
    }

    if (this.phase === 'FIGHT_RESPONSE') {
        if (this.canChallenge(seat)) out.push({ t: 'TAKE' });
        out.push({ t: 'FOLD' });
        return out;
    }

    // ACTION
    var hand = this.hands[seat];

    var all = CardAI.allMelds(hand), seen = {};
    for (i = 0; i < all.length; i++) {
        var key = all[i].slice().sort(function (a, b) { return a - b; }).join(',');
        if (seen[key]) continue;
        seen[key] = 1;
        out.push({ t: 'MELD', cards: all[i].slice() });
    }

    if (this.rules.sapawBeforeMeld || this.hasMeld[seat]) {
        for (i = 0; i < hand.length; i++) {
            if (i > 0 && hand[i] === hand[i - 1]) continue;
            for (j = 0; j < this.melds.length; j++) {
                if (GinMeld.canExtend(this.melds[j].cards, hand[i])) {
                    out.push({ t: 'SAPAW', c: hand[i], m: j });
                }
            }
        }
    }

    var dseen = {};
    for (i = 0; i < hand.length; i++) {
        if (dseen[hand[i]]) continue;
        dseen[hand[i]] = 1;
        out.push({ t: 'DISCARD', c: hand[i] });
    }
    return out;
};

/* =========================================================================
 * 4. AP DUNG NUOC DI
 * ========================================================================= */

/**
 * Ap dung mot nuoc, tra ve su kien cong khai.
 *
 * SU KIEN KHONG DUOC RO TIN KIN. `draw_stock` khong mang truong `card` - neu
 * mang, thi `bot.observe()` cua ca ba ghe deu doc duoc la ma doi thu vua boc,
 * va bot HARD lap tuc choi hay hon moi nguoi that mot cach khong giai thich noi.
 * Hang rao that su la `CardBot.viewFor`, nhung mot su kien ro tin di vong qua
 * duoc hang rao do.
 */
TongitsState.prototype.apply = function (move) {
    if (this.phase === 'OVER') throw new Error('apply after hand over');
    var seat = this.turn, i;

    switch (move.t) {

    case 'DRAW_STOCK': {
        if (this.phase !== 'DRAW') throw new Error('DRAW_STOCK outside DRAW');
        if (!this.stock.length) throw new Error('DRAW_STOCK on empty stock');
        var c = this.stock.pop();
        this._take(seat, null, c);
        this.phase = 'ACTION';
        return { t: 'draw_stock', seat: seat, left: this.stock.length };
    }

    case 'DRAW_DISCARD': {
        if (this.phase !== 'DRAW') throw new Error('DRAW_DISCARD outside DRAW');
        var up = this.discard[this.discard.length - 1];
        if (up === undefined) throw new Error('DRAW_DISCARD on empty pile');
        var cards = move.cards;
        if (!cards || cards.indexOf(up) < 0) throw new Error('DRAW_DISCARD must use the upcard');
        // Bo phai hop le VA phai dung duoc bang dung tay hien tai + la bai.
        if (!this._handHasAll(seat, cards, up)) throw new Error('DRAW_DISCARD cards not in hand');
        if (!(GinMeld.isSet(cards) || GinMeld.isRun(cards))) {
            throw new Error('DRAW_DISCARD cards are not a meld');
        }
        this.discard.pop();
        this._take(seat, null, up);
        this.drewDiscard.push({ seat: seat, card: up });
        this._layMeld(seat, cards);
        this.phase = 'ACTION';
        var evd = { t: 'draw_discard', seat: seat, card: up, cards: cards.slice() };
        if (!this.hands[seat].length) this._finishTongits(seat);
        return evd;
    }

    case 'MELD': {
        if (this.phase !== 'ACTION') throw new Error('MELD outside ACTION');
        if (!(GinMeld.isSet(move.cards) || GinMeld.isRun(move.cards))) {
            throw new Error('MELD cards are not a meld');
        }
        if (!this._handHasAll(seat, move.cards, null)) throw new Error('MELD cards not in hand');
        this._layMeld(seat, move.cards);
        var evm = { t: 'meld', seat: seat, cards: move.cards.slice(),
                    m: this.melds.length - 1 };
        if (!this.hands[seat].length) this._finishTongits(seat);
        return evm;
    }

    case 'SAPAW': {
        if (this.phase !== 'ACTION') throw new Error('SAPAW outside ACTION');
        if (!this.rules.sapawBeforeMeld && !this.hasMeld[seat]) {
            throw new Error('SAPAW before own meld');
        }
        var tgt = this.melds[move.m];
        if (!tgt) throw new Error('SAPAW onto missing meld');
        if (this.hands[seat].indexOf(move.c) < 0) throw new Error('SAPAW card not in hand');
        if (!GinMeld.canExtend(tgt.cards, move.c)) throw new Error('SAPAW card does not fit');

        this._drop(seat, move.c);
        tgt.cards.push(move.c);
        tgt.cards.sort(function (a, b) { return a - b; });
        this.played.push(move.c);

        // Gui bai vao bo cua AI thi NGUOI DO bi khoa quyen ho fight mot vong -
        // xem ghi chu 2 o dau file.
        //
        // 15/09 (anh chot lai): khoa keo DUNG MOT VONG va chi tu het o `_endTurn`
        // cua chinh nguoi bi khoa.
        //
        // 17/09 (anh chot, soi bot tu gui vao bo cua no ma khong bi khoa): luat
        // chuan la GUI VAO BO CUA AI THI NGUOI DO BI KHOA, khong tru chu bo tu
        // gui. Ban cu co `if (tgt.owner !== seat)` nen tu gui la mot nuoc mien
        // phi: vua bot mot la thua vua giu nguyen quyen ho.
        //
        // Tu gui thi khoa dat NGAY TRONG luot cua chinh nguoi bi khoa, ma
        // `_endTurn` lai xoa khoa cua nguoi vua di - khoa se chet ngay khi vua
        // sinh ra. `sapawHold` cho no bo qua DUNG mot lan xoa, nho the khoa song
        // tron luot ke tiep cua nguoi do roi moi tu het.
        this.sapawed[tgt.owner] = true;
        this.sapawMeld[tgt.owner] = move.m;
        this.sapawCard[tgt.owner] = move.c;
        this.sapawCards[tgt.owner].push(move.c);
        if (tgt.owner === seat) this.sapawHold[seat] = true;

        var evs = { t: 'sapaw', seat: seat, card: move.c, m: move.m, owner: tgt.owner };
        if (!this.hands[seat].length) this._finishTongits(seat);
        return evs;
    }

    case 'FIGHT': {
        if (this.phase !== 'DRAW') throw new Error('FIGHT outside DRAW (must fight before drawing)');
        if (!this.canFight(seat)) throw new Error('FIGHT without the right');
        this.fight = { caller: seat, queue: [], idx: 0, takers: [] };
        for (i = 1; i < this.n; i++) this.fight.queue.push((seat + i) % this.n);
        this.phase = 'FIGHT_RESPONSE';
        this.turn  = this.fight.queue[0];
        return { t: 'fight', seat: seat, queue: this.fight.queue.slice() };
    }

    case 'TAKE': {
        if (this.phase !== 'FIGHT_RESPONSE') throw new Error('TAKE outside FIGHT_RESPONSE');
        if (!this.canChallenge(seat)) throw new Error('TAKE without the right');
        this.fight.takers.push(seat);
        var evt = { t: 'take', seat: seat };
        this._nextResponder();
        return evt;
    }

    case 'FOLD': {
        if (this.phase !== 'FIGHT_RESPONSE') throw new Error('FOLD outside FIGHT_RESPONSE');
        this.folded[seat] = true;
        var evf = { t: 'fold', seat: seat };
        this._nextResponder();
        return evf;
    }

    case 'DISCARD': {
        if (this.phase !== 'ACTION') throw new Error('DISCARD outside ACTION');
        if (this.hands[seat].indexOf(move.c) < 0) throw new Error('DISCARD card not in hand');
        this._drop(seat, move.c);
        this.discard.push(move.c);
        this.played.push(move.c);
        var evx = { t: 'discard', seat: seat, card: move.c };
        // La cuoi cung duoc phep BO XUONG BAI de di het - tay trong la thang,
        // khong can giu lai la nao (07 §1.7).
        if (!this.hands[seat].length) { this._finishTongits(seat); return evx; }
        this._endTurn();
        return evx;
    }

    }
    throw new Error('unknown move ' + move.t);
};

TongitsState.prototype._handHasAll = function (seat, cards, allowExtra) {
    var pool = this.hands[seat].slice();
    for (var i = 0; i < cards.length; i++) {
        var k = pool.indexOf(cards[i]);
        if (k < 0) {
            if (allowExtra !== null && cards[i] === allowExtra) continue;
            return false;
        }
        pool.splice(k, 1);
    }
    return true;
};

TongitsState.prototype._take = function (seat, _from, card) {
    this.hands[seat].push(card);
    this.hands[seat].sort(function (a, b) { return a - b; });
};

TongitsState.prototype._drop = function (seat, card) {
    var k = this.hands[seat].indexOf(card);
    if (k >= 0) this.hands[seat].splice(k, 1);
};

TongitsState.prototype._layMeld = function (seat, cards) {
    var cs = cards.slice().sort(function (a, b) { return a - b; });
    for (var i = 0; i < cs.length; i++) {
        this._drop(seat, cs[i]);
        this.played.push(cs[i]);
    }
    this.melds.push({ owner: seat, cards: cs, kind: GinMeld.isSet(cs) ? 'set' : 'run' });
    this.hasMeld[seat] = true;   // CHI o day va o DRAW_DISCARD - xem ghi chu 3
};

/** Sang luot ke. Noc rong o dau luot = het noc (07 §3). */
/** Xoa khoa fight (va dau do tren cac la bi gui) cua mot ghe. */
TongitsState.prototype.clearSapaw = function (seat) {
    this.sapawed[seat] = false;
    this.sapawMeld[seat] = -1;
    this.sapawCard[seat] = -1;
    this.sapawCards[seat] = [];
    this.sapawHold[seat] = false;
};

TongitsState.prototype._endTurn = function () {
    this.turns++;
    // 15/09 (anh chot): KHOA MOT VONG. Khoa dat luc bi gui bai (trong luot cua
    // nguoi gui), nguoi bi khoa choi het luot cua minh trong trang thai bi khoa,
    // roi khoa tu het o day. Xoa o cuoi luot chu khong o dau luot: xoa o dau thi
    // ho van con ho fight duoc ngay trong luot dang le bi khoa.
    // 17/09: khoa vua sinh ra trong CHINH luot nay (tu gui bai vao bo minh) thi
    // bo qua lan xoa dau tien - neu khong no chet truoc khi kip co hieu luc.
    if (this.sapawHold[this.turn]) this.sapawHold[this.turn] = false;
    else this.clearSapaw(this.turn);
    // Xoa o DAY chu khong trong `_beginTurn`: `firstTurn` la dac an cua DUNG nha
    // chia o DUNG luot dau. Neu de `_beginTurn` tu xoa co thi nguoi thu hai cung
    // duoc bo qua pha boc - mot la thua trong noc, va khong co gi bao loi.
    this.firstTurn = false;
    if (this.turns >= TongitsDefs.TURN_CAP) { this._finishStockOut(); return; }
    this.turn = (this.turn + 1) % this.n;
    this._beginTurn();
};

TongitsState.prototype._beginTurn = function () {
    if (!this.stock.length) { this._finishStockOut(); return; }
    this.phase = 'DRAW';
};

TongitsState.prototype._nextResponder = function () {
    this.fight.idx++;
    if (this.fight.idx < this.fight.queue.length) {
        this.turn = this.fight.queue[this.fight.idx];
        return;
    }
    this._finishFight();
};

/* =========================================================================
 * 5. BON DUONG KET THUC (07 §1.7 + BISAKLAT 03/11/2026 o muc 1)
 * ========================================================================= */

/**
 * Chuyen tien tu `from` sang `to`.
 *
 * Rieng ghe 0 bi CAT theo `coins0`: no tra bang coin that, khong the tra qua tui.
 * Bot khong co tui nao de can - chung tra dung bang cuoc.
 */
TongitsState.prototype._pay = function (from, to, amount, delta) {
    var amt = (from === 0) ? Math.min(amount, this.coins0) : amount;
    if (amt <= 0) return 0;
    this.gold[from] -= amt;
    this.gold[to]   += amt;
    if (from === 0) this.coins0 -= amt;
    if (to === 0)   this.coins0 += amt;
    delta[from] -= amt;
    delta[to]   += amt;
    return amt;
};

TongitsState.prototype._mul = function (seat) {
    return (this.rules.burnedDouble && this.isBurned(seat)) ? 2 : 1;
};

TongitsState.prototype._points = function () {
    var p = [];
    for (var i = 0; i < this.n; i++) p.push(this.handPoints(i));
    return p;
};

TongitsState.prototype._finishTongits = function (seat) {
    var delta = [0, 0, 0], i;
    var unit  = this.stake * this.rules.tongitsMul;
    for (i = 0; i < this.n; i++) {
        if (i === seat) continue;
        this._pay(i, seat, unit * this._mul(i), delta);
    }
    this._over('TONGITS', seat, delta, { });
};

/**
 * Moi doi thu tra PAY.BISAKLAT x cuoc qua `_pay` (ghe 0 bi cat theo coin that,
 * nhu moi khoan khac). Khong nhan `_mul`: chua ai kip ha bo nen khong ai chay -
 * `burned` cua ket qua ep ve false de bang ket van khong ghi "(burned x2)".
 * Bai cua nguoi thang GIU tren tay (khong ha ra `melds`); `groups` = cach tach
 * bo de man chuc mung bay bai ra theo tung bo.
 */
TongitsState.prototype._finishBisaklat = function (seat) {
    var delta = [0, 0, 0], i;
    var unit = this.stake * TongitsDefs.PAY.BISAKLAT;
    for (i = 0; i < this.n; i++) {
        if (i === seat) continue;
        this._pay(i, seat, unit, delta);
    }
    this._over('BISAKLAT', seat, delta, {
        groups: GinMeld.best(this.hands[seat]).melds,
        burned: [false, false, false]
    });
};

TongitsState.prototype._finishFight = function () {
    var f = this.fight, delta = [0, 0, 0], i, s;
    var folders = [];
    for (i = 0; i < f.queue.length; i++) if (this.folded[f.queue[i]]) folders.push(f.queue[i]);

    // 15/09 (anh chot lan 2):
    //  1. So diem giua nguoi HO va nhung nguoi NHAN; thap nhat thang. Hoa
    //     nguoi ho / nguoi nhan -> nguoi nhan thang; hoa hai nguoi nhan ->
    //     ai nhan SOM hon thang (`pool` da xep dung thu tu tra loi).
    //     Khong ai nhan -> nguoi ho thang luon.
    //  2. Moi nguoi thua tra cho NGUOI THANG (khong phai nguoi ho):
    //     - BO (khong chay)         : 1 x cuoc
    //     - CHAY (bat buoc phai bo) : 2 x cuoc
    //     - trong cuoc so bai ma thua (ho bi bat / nhan roi thua): 3 x cuoc
    //       (anh chot lan 3, 15/09). Khong nhan _mul: ai duoc ho / nhan thi da
    //       ha bo, khong the chay.
    var pool = [f.caller].concat(f.takers);
    var pts  = this._points();
    var best = pool[0];
    for (i = 1; i < pool.length; i++) {
        s = pool[i];
        if (pts[s] < pts[best]) { best = s; continue; }
        if (pts[s] === pts[best] && this.rules.tieFavorsChallenged && best === f.caller) best = s;
    }
    var caught = (best !== f.caller);

    for (i = 0; i < folders.length; i++) {
        s = folders[i];
        this._pay(s, best, this.stake * TongitsDefs.PAY.FOLD * this._mul(s), delta);
    }
    for (i = 0; i < pool.length; i++) {
        s = pool[i];
        if (s === best) continue;
        this._pay(s, best, this.stake * TongitsDefs.PAY.FIGHT, delta);
    }
    this._over('FIGHT', best, delta,
               { caller: f.caller, takers: f.takers.slice(), folders: folders, caught: caught });
};

TongitsState.prototype._finishStockOut = function () {
    var delta = [0, 0, 0], pts = this._points(), i;

    var low = pts[0];
    for (i = 1; i < this.n; i++) if (pts[i] < low) low = pts[i];
    var winners = [];
    for (i = 0; i < this.n; i++) if (pts[i] === low) winners.push(i);

    // Hoa diem thi chia doi tien (07 §1.7). Chia cho nguyen khong het thi phan
    // du ve nguoi ngoi truoc trong `winners` - lech <= 2 chip, va bat bien tong
    // chip van dung.
    for (i = 0; i < this.n; i++) {
        if (winners.indexOf(i) >= 0) continue;
        var total = this.stake * TongitsDefs.PAY.STOCK_OUT * this._mul(i);
        var each  = Math.floor(total / winners.length);
        var rest  = total - each * winners.length;
        for (var w = 0; w < winners.length; w++) {
            this._pay(i, winners[w], each + (w === 0 ? rest : 0), delta);
        }
    }

    this._over('STOCK_OUT', winners[0], delta, { winners: winners });
};

TongitsState.prototype._over = function (type, winner, delta, extra) {
    var burned = [], i;
    for (i = 0; i < this.n; i++) burned.push(this.isBurned(i));

    this.result = {
        type:   type,
        winner: winner,
        delta:  delta,
        points: this._points(),
        counts: [this.hands[0].length, this.hands[1].length, this.hands[2].length],
        burned: burned,
        handNo: this.handNo,
        turns:  this.turns
    };
    for (var k in extra) this.result[k] = extra[k];

    this.phase = 'OVER';
    this.fight = null;
};

/** Doi nha chia sang nguoi ke, goi truoc `newHand()` cua van sau. */
TongitsState.prototype.rotateDealer = function () {
    this.dealer = (this.dealer + 1) % this.n;
    this.turn   = this.dealer;
    return this.dealer;
};

/* =========================================================================
 * 6. LUU VAN DO (07 §3)
 * ========================================================================= */

/**
 * Van Tongits dai 4-8 phut nen luu giua chung la BAT BUOC.
 *
 * Luu ca `rng` (con tro xorshift) chu khong chi `seed`: khoi phuc bang seed goc
 * la boc lai dung nhung la da boc, tuc la nguoi choi doi ung dung ra vao mot lan
 * de xem truoc noc. `CardRng` giu trang thai o `.s`.
 */
TongitsState.prototype.serialize = function () {
    return {
        v: 1,
        seed: this.seed, rngs: this.rng.s,
        rules: this.rules, stake: this.stake, matchHands: this.matchHands,
        gold: this.gold.slice(), coins0: this.coins0,
        dealer: this.dealer, handNo: this.handNo,
        hands: [this.hands[0].slice(), this.hands[1].slice(), this.hands[2].slice()],
        melds: JSON.parse(JSON.stringify(this.melds)),
        stock: this.stock.slice(), discard: this.discard.slice(),
        turn: this.turn, phase: this.phase, firstTurn: this.firstTurn, turns: this.turns,
        sapawed: this.sapawed.slice(), sapawMeld: this.sapawMeld.slice(), sapawCard: this.sapawCard.slice(),
        sapawCards: this.sapawCards.map(function (a) { return a.slice(); }),
        sapawHold: this.sapawHold.slice(),
        hasMeld: this.hasMeld.slice(),
        folded: this.folded.slice(),
        played: this.played.slice(),
        drewDiscard: JSON.parse(JSON.stringify(this.drewDiscard)),
        fight: this.fight ? JSON.parse(JSON.stringify(this.fight)) : null
    };
};

TongitsState.restore = function (o) {
    if (!o || o.v !== 1 || !o.hands || o.hands.length !== 3) return null;
    // Van dang trong FIGHT_RESPONSE khong luu duoc cho ra hon: man fight la mot
    // chuoi hoat canh co nhip, khoi phuc giua chung se hien mot bang tra loi
    // trong. Tu choi ban luu do, nguoi choi mat mot van chu khong ket mot van ma.
    if (o.phase === 'OVER' || o.phase === 'FIGHT_RESPONSE') return null;

    var st = new TongitsState(o.seed, {
        rules: o.rules, stake: o.stake, matchHands: o.matchHands
    });
    st.rng.s       = o.rngs | 0;   // xorshift32 lam viec tren int32 CO DAU
    // Ban luu cu (truoc 21/09) chi co `chips`: coi nhu tran bat dau lai tu 0.
    // Tha thiet mot tran con hon doc sai thang thua.
    st.gold        = o.gold ? o.gold.slice() : [0, 0, 0];
    st.coins0      = o.coins0 | 0;   // ban choi keo lai theo vi ngay sau khi restore
    st.dealer      = o.dealer;
    st.handNo      = o.handNo;
    st.hands       = [o.hands[0].slice(), o.hands[1].slice(), o.hands[2].slice()];
    st.melds       = JSON.parse(JSON.stringify(o.melds));
    st.stock       = o.stock.slice();
    st.discard     = o.discard.slice();
    st.turn        = o.turn;
    st.phase       = o.phase;
    st.firstTurn   = !!o.firstTurn;
    st.turns       = o.turns | 0;
    st.sapawed     = o.sapawed.slice();
    st.sapawMeld   = (o.sapawMeld || [-1, -1, -1]).slice();
    st.sapawCard   = (o.sapawCard || [-1, -1, -1]).slice();
    st.sapawCards  = (o.sapawCards || [[], [], []]).map(function (a) { return a.slice(); });
    st.sapawHold   = (o.sapawHold || [false, false, false]).slice();
    st.hasMeld     = o.hasMeld.slice();
    st.folded      = o.folded.slice();
    st.played      = o.played.slice();
    st.drewDiscard = JSON.parse(JSON.stringify(o.drewDiscard || []));
    st.fight       = null;
    st.result      = null;
    return st;
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TongitsState: TongitsState };
}
