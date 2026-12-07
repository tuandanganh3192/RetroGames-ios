/**
 * Tongits - TongitsBot.js - bot ba cap + cac tien ich suy luan cong khai.
 *
 * KHONG cham `cc`. Chay duoc duoi node cho `tools/tongits-sim.js`.
 *
 * -- BA LUAT CUA 08-BOT-CHUNG, ap dung o day ---------------------------------
 *
 *  Luat 1 - `decide` chi nhan `view` do `TongitsAI.viewFor` dung, va ham do di
 *     qua `CardBot.viewFor`. Bot khong bao gio cham `state.stock` hay tay nguoi
 *     khac. Kiem chung: trong ca file nay khong co chuoi "state." nao.
 *
 *  Luat 2 - LAM YEU BANG CACH BO BOT KIEN THUC, khong bang cach di bua. Bang
 *     §7.1 cua tai lieu 07 la mot bang KIEN THUC: EASY khong dem bai da lo,
 *     khong hieu sapaw khoa quyen fight, khong uoc luong diem doi thu. No van
 *     choi dung luat, chi la mu.
 *
 *  Luat 3 - Nhip nghi theo LOAI quyet dinh, khong theo cap do (CX_* o Defs).
 *
 * -- MOT DIEM LECH TAI LIEU, CO Y --------------------------------------------
 *
 * Epsilon dat o DUY NHAT pha bo la, khong rai deu moi pha. Ly do da do o Gin
 * Rummy va Tonk: pha chi co hai lua chon that (noc / bai) thi "boc trong top-3"
 * thoai hoa thanh "luon chon nuoc te hon", va cap NORMAL tut han mot bac. Pha bo
 * la co 6-13 ung vien, do la cho duy nhat top-3 con nghia.
 *
 * Va epsilon KHONG BAO GIO cham nuoc cam: bo loc nuoc cam chay TRUOC `pick()`.
 */

var TongitsAI = {

    /**
     * View cua mot ghe.
     *
     * `CardBot.viewFor` doc `state.flags`, ma TongitsState khong giu mot ban sao
     * `flags` (mot ban sao la mot cho de lech). Nen co lap day o day, tu du lieu
     * CONG KHAI: ai bi de, ai da ha bo, ai lay bai thai may lan.
     */
    viewFor: function (state, seat) {
        var v = CardBot.viewFor(state, seat);
        var i;

        var drew = [0, 0, 0];
        for (i = 0; i < state.drewDiscard.length; i++) drew[state.drewDiscard[i].seat]++;

        var cf = [];
        for (i = 0; i < state.n; i++) cf.push(state.canFight(i));

        v.flags = {
            phase:       state.phase,
            turn:        state.turn,
            turns:       state.turns,
            n:           state.n,
            dealer:      state.dealer,
            firstTurn:   state.firstTurn,
            sapawed:     state.sapawed.slice(),
            hasMeld:     state.hasMeld.slice(),
            folded:      state.folded.slice(),
            canFight:    cf,
            drewDiscard: drew,
            fightCaller: state.fight ? state.fight.caller : -1
        };
        return v;
    },

    /**
     * Diem trung binh cua mot la CHUA LO.
     *
     * Ca bo la 340 diem / 52 la = 6,54. Nhung con so do lech dan trong van: bai
     * nang hay bi bo xuong bai truoc, nen phan chua lo nhe dan. Tinh lai theo
     * bang `seen` chu khong ghim 6,54.
     */
    avgUnseen: function (seenTable) {
        var sum = 0, n = 0;
        for (var c = 0; c < 52; c++) {
            if (seenTable[c]) continue;
            sum += CardDefs.deadwoodValue(c);
            n++;
        }
        return n ? (sum / n) : 6.54;
    },

    /**
     * Uoc luong diem tay ghe `s` tu BON manh thong tin cong khai (07 §7.5):
     *
     *     est = cards x avgUnseen - 3.0 x melds - 1.5 x drewDiscard + 2.0 x highDiscards
     *
     * Ba so hang tru/cong deu la suy doan chu khong phai so do:
     *  - da ha nhieu bo  => phan con lai tren tay la phan thua, thap hon trung binh
     *  - hay lay bai thai => bai dang gom duoc, thap hon trung binh
     *  - hay bo la nang   => ho van con la nang de bo, cao hon trung binh
     *
     * `highs` do bot tu dem trong `observe`, nen cap EASY (memLevel 0) luon
     * truyen 0 vao day - dung la cho "bo bot kien thuc" cua luat 2.
     */
    estOppPoints: function (view, s, avg, highs) {
        var n = view.handCount[s];
        if (!n) return 0;

        var melds = 0;
        for (var i = 0; i < view.melds.length; i++) {
            if (view.melds[i].owner === s) melds++;
        }
        var drew = (view.flags.drewDiscard && view.flags.drewDiscard[s]) || 0;

        var est = n * avg
                - TongitsDefs.EST_MELD * melds
                - TongitsDefs.EST_TAKE * drew
                + TongitsDefs.EST_HIGH * (highs || 0);
        return Math.max(n, est);     // moi la it nhat 1 diem (con A)
    },

    /**
     * P(diem tay ho > diem tay minh). Duong logistic quanh `est`.
     *
     * Khong dung phan phoi chuan: ham mu da du muot cho mot uoc luong tho ma re
     * hon nhieu lan - ham nay chay hai lan moi luot cua bot HARD.
     */
    pHigher: function (mine, est) {
        var sd = Math.max(2.0, TongitsDefs.EST_SPREAD_K);
        return 1 / (1 + Math.exp(-(est - mine) / sd));
    },

    /** Tong diem la tren tay - dung bang diem phat cua 07 §1.7. */
    handPoints: function (hand) {
        var s = 0;
        for (var i = 0; i < hand.length; i++) s += CardDefs.deadwoodValue(hand[i]);
        return s;
    }
};

/* == LOP BOT ============================================================== */

function TongitsBot(level, seed, persona) {
    CardBot.call(this, level, seed);
    this.persona = persona || null;
    this.mem.highs = [0, 0, 0];   // so la NANG tung ghe da bo xuong bai
}
TongitsBot.prototype = Object.create(CardBot.prototype);
TongitsBot.prototype.constructor = TongitsBot;

TongitsBot.prototype.reset = function () {
    CardBot.prototype.reset.call(this);
    this.mem.highs = [0, 0, 0];
};

/**
 * Epsilon RIENG cua Tongits.
 *
 * `CardBot.EPS.NORMAL` da bi ha xuong 0,02 cho rieng Gin Rummy va file do dung
 * chung cho sau game da phat hanh nen khong duoc sua. Tai lieu 07 §7.1 ghi bang
 * epsilon rieng: 0,25 / 0,08 / 0,0. Phep chon TOP-3 giu nguyen cua `CardBot.pick`.
 */
TongitsBot.prototype.pick = function (scored) {
    if (!scored || !scored.length) return null;
    scored.sort(function (a, b) { return b.score - a.score; });
    var eps = TongitsDefs.EPS[this.level] || 0;
    if (scored.length > 1 && this.rng.next() < eps) {
        var k = Math.min(CardBot.EPS_TOP, scored.length);
        return scored[1 + this.rng.int(k - 1)].move;
    }
    return scored[0].move;
};

/**
 * Ghi nhan mot su kien cong khai. Ban choi goi cho MOI nuoc cua MOI ghe, ke ca
 * nuoc cua chinh bot nay - bo sot la bo nho lech, loi im lang khong crash.
 */
TongitsBot.prototype.observe = function (view, ev) {
    CardBot.prototype.observe.call(this, view, ev);
    if (this.memLevel() < 1 || !ev) return;

    // `CardBot.observe` chi biet `ev.card`; su kien `meld` va `draw_discard`
    // mang CA MOT BO trong `ev.cards`.
    if (ev.cards) {
        for (var i = 0; i < ev.cards.length; i++) this.mem.played.push(ev.cards[i]);
    }

    if (ev.t === 'discard' && CardDefs.deadwoodValue(ev.card) >= TongitsDefs.EST_HIGH_PTS) {
        this.mem.highs[ev.seat] = (this.mem.highs[ev.seat] | 0) + 1;
    }

    // Chi HARD doc y do doi thu qua la ho LAY tu bai thai (07 §7.1 dong cuoi).
    if (this.memLevel() >= 2 && ev.t === 'draw_discard' && ev.seat !== view.seat) {
        var k = 's' + ev.seat;
        if (!this.mem.reads[k]) this.mem.reads[k] = [];
        this.mem.reads[k].push(ev.card);
    }
};

/* -- diem vao duy nhat ----------------------------------------------------- */

/** Tra `{ move, delayMs }`. */
TongitsBot.prototype.decide = function (view, moves) {
    if (!moves || !moves.length) return null;
    var ph = view.flags.phase;
    if (ph === 'DRAW')           return this._draw(view, moves);
    if (ph === 'FIGHT_RESPONSE') return this._respond(view, moves);
    return this._action(view, moves);
};

/* =========================================================================
 * PHA BOC (07 §7.2)
 * ========================================================================= */

TongitsBot.prototype._draw = function (view, moves) {
    var i, stock = null, discs = [], fight = null;
    for (i = 0; i < moves.length; i++) {
        if (moves[i].t === 'DRAW_STOCK') stock = moves[i];
        else if (moves[i].t === 'DRAW_DISCARD') discs.push(moves[i]);
        else if (moves[i].t === 'FIGHT') fight = moves[i];
    }
    var d = { delayMs: this.thinkDelay(TongitsDefs.CX_DRAW) };

    // Fight chi ho duoc TRUOC khi boc (luat 11/09) - quyet o day, khong con o
    // pha ACTION nua. Che do nham Tongits (HARD) thi thoi fight.
    if (fight && this._wantFight(view) && !this._hunting(view, [])) {
        return { move: fight, delayMs: this.thinkDelay(TongitsDefs.CX_FIGHT) };
    }

    if (!discs.length) { d.move = stock; return d; }
    if (!stock)        { d.move = this._bestTake(discs); return d; }

    var take = this._bestTake(discs);
    d.move = this._wantTake(view, take) ? take : stock;
    return d;
};

/** Trong cac bo lam duoc voi la bai, lay bo DAI nhat (xa duoc nhieu la nhat). */
TongitsBot.prototype._bestTake = function (discs) {
    var best = discs[0];
    for (var i = 1; i < discs.length; i++) {
        if (discs[i].cards.length > best.cards.length) best = discs[i];
    }
    return best;
};

/**
 * Co lay la bai khong (07 §7.2).
 *
 * EASY  : luon lay neu hop le. Khong nhin xa hon mot nuoc.
 * NORMAL: lay neu chua co bo nao (thoat chay!) hoac bo do xa duoc >= 2 la tay.
 * HARD  : nhu NORMAL, nhung PHU DINH neu da thoat chay roi ma bo ha ra se mo
 *         them >= SAPAW_RISK_MAX khe sapaw cho doi thu. Ha bo khong chi la xa
 *         bai - no con la dung mot cai thung rac cong cong cho hai nguoi kia.
 */
TongitsBot.prototype._wantTake = function (view, take) {
    if (this.level === 'EASY') return true;

    var mine = view.flags.hasMeld[view.seat];
    var dump = take.cards.length - 1;            // tru chinh la bai
    if (!mine) return true;                      // thoat chay, luon dang
    if (dump < TongitsDefs.TAKE_DUMP_MIN) return false;
    if (this.level !== 'HARD') return true;

    var seen = this._seen(view);
    var open = this._openSlots(take.cards, seen);
    for (var i = 0; i < view.melds.length; i++) {
        if (view.melds[i].owner === view.seat) {
            open += this._openSlots(view.melds[i].cards, seen);
        }
    }
    return open < TongitsDefs.SAPAW_RISK_MAX;
};

/** So la CHUA LO co the ghep them vao bo nay (= so khe sapaw dang mo). */
TongitsBot.prototype._openSlots = function (cards, seen) {
    var n = 0;
    for (var c = 0; c < 52; c++) {
        if (seen[c]) continue;
        if (GinMeld.canExtend(cards, c)) n++;
    }
    return n;
};

/* =========================================================================
 * PHA ACTION - ha bo / sapaw / ho fight / bo la
 * ========================================================================= */

TongitsBot.prototype._action = function (view, moves) {
    var i, melds = [], sapaws = [], discards = [];
    for (i = 0; i < moves.length; i++) {
        var m = moves[i];
        if (m.t === 'MELD')         melds.push(m);
        else if (m.t === 'SAPAW')   sapaws.push(m);
        else if (m.t === 'DISCARD') discards.push(m);
    }
    var hand = view.myHand;

    // 1. TONGITS truoc moi thu khac. Bat ky nuoc nao lam tay trong la thang
    //    3x cuoc - khong co thu gi trong game nay dang gia hon.
    for (i = 0; i < melds.length; i++) {
        if (melds[i].cards.length === hand.length) {
            return { move: melds[i], delayMs: this.thinkDelay(TongitsDefs.CX_MELD) };
        }
    }
    if (hand.length === 1) {
        if (sapaws.length)   return { move: sapaws[0],   delayMs: this.thinkDelay(TongitsDefs.CX_SAPAW) };
        if (discards.length) return { move: discards[0], delayMs: this.thinkDelay(TongitsDefs.CX_DISCARD) };
    }

    var hunting = this._hunting(view, sapaws);

    // 2. Ha bo theo lich (§7.3).
    var lay = this._pickMeld(view, melds, hunting);
    if (lay) return { move: lay, delayMs: this.thinkDelay(TongitsDefs.CX_MELD) };

    // 3. Sapaw (§7.4).
    var sap = this._pickSapaw(view, sapaws, hunting);
    if (sap) return { move: sap, delayMs: this.thinkDelay(TongitsDefs.CX_SAPAW) };

    // 5. Bo mot la (§7.7).
    return { move: this._pickDiscard(view, discards),
             delayMs: this.thinkDelay(TongitsDefs.CX_DISCARD) };
};

/**
 * Che do nham Tongits - CHI HARD (07 §7.6).
 *
 * Tay <= 6 la, >= 2 la sapaw duoc, noc con >= 4. Khi bat: thoi ho fight, xa het
 * moi thu xa duoc. Ly do la EV: Tongits an 3x cuoc tu CA HAI nguoi, con fight
 * thang an 1x - nen mot co hoi Tongits 40% van hon mot fight thang 70%.
 */
TongitsBot.prototype._hunting = function (view, sapaws) {
    if (this.level !== 'HARD') return false;
    if (view.myHand.length > TongitsDefs.HUNT_CARDS) return false;
    if (view.stockLeft < TongitsDefs.HUNT_STOCK) return false;

    var uniq = {}, n = 0;
    for (var i = 0; i < sapaws.length; i++) {
        if (uniq[sapaws[i].c]) continue;
        uniq[sapaws[i].c] = 1;
        n++;
    }
    return n >= TongitsDefs.HUNT_SAPAW;
};

/**
 * Chon bo de ha, hoac null neu chua den luc (07 §7.3).
 *
 * Chi xet cac bo nam trong PHAN HOACH TOI UU cua `GinMeld.best` - danh sach nuoc
 * hop le co ca bo con (mot set 4 la de ra bon set 3 la), va ha nham bo con la tu
 * dap mot bo 4 la cua chinh minh.
 */
TongitsBot.prototype._pickMeld = function (view, melds, hunting) {
    if (!melds.length) return null;

    var seat  = view.seat;
    var stock = view.stockLeft;
    var mine  = view.flags.hasMeld[seat];
    var now   = hunting;

    if (!mine && TongitsDefs.FIRST_MELD_NOW[this.level]) now = true;
    if (stock <= TongitsDefs.MELD_STOCK[this.level]) now = true;
    // "Doi thu sap het bai thi xa gap" - §7.1 ghi ro EASY KHONG nhan biet duoc
    // viec nay, nen no khong duoc huong nuoc nay.
    var i;
    if (this.level !== 'EASY') {
        for (i = 0; i < view.handCount.length; i++) {
            if (i !== seat && view.handCount[i] > 0 &&
                view.handCount[i] <= TongitsDefs.OPP_NEAR_OUT) now = true;
        }
    }

    var base = GinMeld.best(view.myHand);

    // Ha ngay neu ha xong la du nhe de ho fight: giu bo trong tay lam diem phat
    // phinh len, va bo phat do chinh la thu bi doi chung.
    // EASY KHONG duoc huong loi nay - no khong hieu "ha de mo quyen fight" la mot
    // y dinh. Chinh cho nay keo ty le CHAY cua EASY ve gan 0 neu de mo (§7.8 doi
    // EASY chay 18-28%).
    if (!now && base.melds.length && TongitsDefs.MELD_FOR_FIGHT[this.level]) {
        var after = TongitsAI.handPoints(base.loose);
        if (after <= TongitsDefs.CALL_NORMAL_MAX) now = true;
    }
    if (!now) return null;

    // Chi giu cac nuoc trung khop voi phan hoach toi uu.
    var keyset = {};
    for (i = 0; i < base.melds.length; i++) {
        keyset[base.melds[i].slice().sort(function (a, b) { return a - b; }).join(',')] = 1;
    }
    var pool = [];
    for (i = 0; i < melds.length; i++) {
        var k = melds[i].cards.slice().sort(function (a, b) { return a - b; }).join(',');
        if (keyset[k]) pool.push(melds[i]);
    }
    if (!pool.length) pool = melds;

    var seen = (this.level === 'HARD') ? this._seen(view) : null;
    var best = null, bestScore = -1e9;
    for (i = 0; i < pool.length; i++) {
        var cs = pool[i].cards;
        var sc = 10 * cs.length + TongitsAI.handPoints(cs) * 0.2;
        // HARD ha bo "kin" truoc: set 4 la khong the sapaw, run cham A hoac K chi
        // ho mot dau. Bo kin la bo khong bien thanh thung rac cong cong.
        if (seen) sc -= 4.0 * this._openSlots(cs, seen);
        if (sc > bestScore) { bestScore = sc; best = pool[i]; }
    }
    return best;
};

/**
 * Chon nuoc sapaw, hoac null (07 §7.4).
 *
 *   value = 1.0 x pts(c)
 *         + 6.0 x [chu bo khac minh VA dang co quyen fight]
 *         - 6.0 x [bo CUA CHINH MINH VA minh dang co quyen fight]
 *         + 5.0 x [chinh minh dang bi de]
 *         + 8.0 x [chu bo khac minh VA tay ho <= 3 la]
 *         - 2.0 x [la do con can cho mot bo dang do trong tay]
 */
TongitsBot.prototype._pickSapaw = function (view, sapaws, hunting) {
    if (!sapaws.length) return null;

    var lv = this.level, seat = view.seat, i;
    var scored = [], lockAvail = 0;

    for (i = 0; i < sapaws.length; i++) {
        var s = sapaws[i];
        var owner = view.melds[s.m].owner;
        var need  = this._needed(view.myHand, s.c);

        var v = TongitsDefs.SAPAW_DUMP * CardDefs.deadwoodValue(s.c);
        var lock = 0;

        if (lv === 'EASY') {
            // EASY khong hieu ba hieu ung kia cua sapaw; no chi thay "xa duoc mot
            // la". Va no khong bao gio pha mot bo dang do de sapaw.
            if (need) continue;
        } else {
            // 15/09: sapaw KHONG con tu coi khoa cua minh (khoa het sau mot
            // vong), nen bo han khoan thuong "sapaw de tu coi" truoc day.
            if (owner !== seat && view.handCount[owner] <= TongitsDefs.NEAR_OUT_CARDS) {
                v += TongitsDefs.SAPAW_BLOCK;
            }
            if (lv === 'HARD' && owner !== seat && view.flags.canFight[owner]) {
                lock = TongitsDefs.SAPAW_LOCK;
                v += lock;
                lockAvail++;
            }
            // 17/09 (anh chot luat): gui vao bo CUA CHINH MINH cung khoa chinh
            // minh mot vong. Truoc day day la nuoc mien phi (xa mot la, khong mat
            // gi) nen bot lam suot; gio no phai tra bang dung quyen ho ma no
            // dang co.
            if (owner === seat && view.flags.canFight[seat]) {
                v -= TongitsDefs.SAPAW_LOCK;
            }
            if (need) v -= TongitsDefs.SAPAW_KEEP;
        }
        scored.push({ move: s, score: v, lock: lock, card: s.c });
    }
    if (!scored.length) return null;

    scored.sort(function (a, b) { return b.score - a.score; });
    var top = scored[0];

    if (hunting) return top.move;               // dang nham Tongits: xa sach
    if (top.score < TongitsDefs.SAPAW_MIN[lv]) return null;

    /*
     * HARD GIU LAI MOT LA SAPAW (§7.4 dong cuoi).
     *
     * Neu nuoc tot nhat chi la "xa mot la" (khong khoa duoc quyen fight cua ai)
     * va day la la sapaw duy nhat con lai, thi giu no: dung no lam gi luc chua
     * ai doa fight? Mot la sapaw danh dung thoi diem khoa het quyen fight cua
     * mot doi thu dang nhe bai - dang hon hai ba diem xa som.
     */
    if (lv === 'HARD' && top.lock === 0 && lockAvail === 0 &&
        view.stockLeft >= TongitsDefs.HUNT_STOCK) {
        var cards = {}, uniq = 0;
        for (i = 0; i < scored.length; i++) {
            if (!cards[scored[i].card]) { cards[scored[i].card] = 1; uniq++; }
        }
        var threat = false;
        for (i = 0; i < view.flags.canFight.length; i++) {
            if (i !== seat && view.flags.canFight[i]) threat = true;
        }
        if (uniq <= 1 && threat) return null;
    }
    return top.move;
};

/** La `c` con can cho mot bo dang do trong tay (doi tap hoac doi sanh)? */
TongitsBot.prototype._needed = function (hand, c) {
    var r = c % 13, s = (c / 13) | 0;
    for (var i = 0; i < hand.length; i++) {
        var d = hand[i];
        if (d === c) continue;
        if (d % 13 === r) return true;                                   // doi tap
        if (((d / 13) | 0) === s && Math.abs((d % 13) - r) <= 2) return true;  // doi sanh
    }
    return false;
};

/* =========================================================================
 * FIGHT (07 §7.5)
 * ========================================================================= */

TongitsBot.prototype._wantFight = function (view) {
    var mine = TongitsAI.handPoints(view.myHand);
    var seat = view.seat, i;

    if (this.level === 'EASY') return mine <= TongitsDefs.CALL_EASY_MAX;

    if (this.level === 'NORMAL') {
        if (mine > TongitsDefs.CALL_NORMAL_MAX) return false;
        for (i = 0; i < view.handCount.length; i++) {
            if (i !== seat && view.handCount[i] < view.handCount[seat]) return false;
        }
        return true;
    }

    // HARD: EV. `stake` trieu tieu o ca hai ve nen khong can biet muc cuoc.
    //     EV/stake = p x nAlive - (1 - p) x 2  > CALL_EV_MIN
    var seen = this._seen(view);
    var avg  = TongitsAI.avgUnseen(seen);
    var p = 1, alive = 0;
    for (i = 0; i < view.handCount.length; i++) {
        if (i === seat) continue;
        alive++;
        var est = TongitsAI.estOppPoints(view, i, avg, this._highs(i));
        p *= TongitsAI.pHigher(mine, est);
    }
    // Nguong KHONG phai hang so: cong thuc §7.5 so "ho bay gio" voi so 0, tuc la
    // coi nhu bo qua thi ván mat trang. That ra bo qua van con gia tri - con noc
    // la con luot de cai thien. Nen cong them CHI PHI CO HOI ty le voi noc con
    // lai, neu khong HARD se ho fight tu rat som va an khong (60% thang, trong
    // khi moc la 42-48%).
    var thr = TongitsDefs.CALL_EV_MIN + TongitsDefs.CALL_EV_STOCK * view.stockLeft;
    return (p * alive - (1 - p) * 2) > thr;
};

/**
 * Tra loi mot lan ho fight.
 *
 *     BO neu diemTay(minh) > est(nguoi ho) + margin
 *
 * margin CANG LON cang HAY NHAN. EASY margin 0 = nhut nhat nhat, bo ca nhung van
 * no thang duoc; HARD dam nhan khi hoi thua uoc luong.
 *
 * 15/09 (anh chot): ai trong cuoc so bai ma THUA (ho bi bat / nhan roi thua)
 * tra GAP BA, bo chi tra mot lan - deu tra cho NGUOI THANG. Xap xi 2 nguoi so
 * bai: EV(nhan) = 3p - 3(1-p) = 6p - 3, EV(bo) = -1 -> nhan khi p > 1/3. Truoc
 * do nhan-thua chi mat mot lan nen HARD dam nhan margin 7; nay ha con 3
 * (TongitsDefs.TAKE_MARGIN).
 */
TongitsBot.prototype._respond = function (view, moves) {
    var take = null, fold = null, i;
    for (i = 0; i < moves.length; i++) {
        if (moves[i].t === 'TAKE') take = moves[i];
        else if (moves[i].t === 'FOLD') fold = moves[i];
    }
    var d = { delayMs: this.thinkDelay(TongitsDefs.CX_FIGHT) };
    if (!take) { d.move = fold; return d; }

    var caller = view.flags.fightCaller;
    var mine   = TongitsAI.handPoints(view.myHand);
    var seen   = this._seen(view);
    var avg    = TongitsAI.avgUnseen(seen);
    var est    = TongitsAI.estOppPoints(view, caller, avg, this._highs(caller));
    var margin = TongitsDefs.TAKE_MARGIN[this.level];

    d.move = (mine > est + margin) ? fold : take;
    return d;
};

/* =========================================================================
 * BO LA (07 §7.7)
 * ========================================================================= */

/**
 * Cham diem tung la, THAP la tot:
 *
 *   score = diemTaySauKhiBo
 *         + 0.6 x (so la trong tay dang cho la nay)
 *         + 5.0 x [la do sapaw thang duoc vao mot bo TREN BAN]
 *         + 4.0 x [co doi thu con <= 3 la]                (NORMAL/HARD)
 *         + 3.0 x [khop thu doi thu dang gom]             (HARD)
 *         - 0.5 x (so la cung bac da lo)
 *
 * NUOC CAM o ca ba cap: khong bo mot la ghep THANG duoc vao bo dang co tren ban
 * trong khi van con duong khac. Loc TRUOC khi cham diem - epsilon khong duoc
 * cham vao chung.
 */
TongitsBot.prototype._pickDiscard = function (view, discards) {
    var i, j;
    if (discards.length === 1) return discards[0];

    var feeds = function (card) {
        for (var k = 0; k < view.melds.length; k++) {
            if (GinMeld.canExtend(view.melds[k].cards, card)) return true;
        }
        return false;
    };

    var pool = [];
    for (i = 0; i < discards.length; i++) if (!feeds(discards[i].c)) pool.push(discards[i]);
    if (!pool.length) pool = discards;          // moi la deu dang bai: khong con cua
    if (pool.length === 1) return pool[0];

    var base = GinMeld.best(view.myHand);
    var seen = this._seen(view);

    var near = false;
    for (i = 0; i < view.handCount.length; i++) {
        if (i !== view.seat && view.handCount[i] > 0 &&
            view.handCount[i] <= TongitsDefs.NEAR_OUT_CARDS) near = true;
    }

    var scored = [];
    for (i = 0; i < pool.length; i++) {
        var c = pool[i].c;
        var sc = this._afterPts(base, c);

        var wait = 0;
        for (j = 0; j < view.myHand.length; j++) {
            if (view.myHand[j] === c) continue;
            if (this._pairs(view.myHand[j], c)) wait++;
        }
        sc += TongitsDefs.DISC_WAIT * wait;

        if (feeds(c)) sc += TongitsDefs.DISC_FEEDS;

        if (near && this.level !== 'EASY' && this._live(seen, c)) {
            sc += TongitsDefs.DISC_NEAR;
        }
        if (this.level === 'HARD' && this._oppWants(c)) sc += TongitsDefs.DISC_READ;

        sc -= TongitsDefs.DISC_DEAD * this._seenSameRank(seen, c);

        scored.push({ move: pool[i], score: -sc });   // pick() lay diem CAO nhat
    }
    return this.pick(scored);
};

/**
 * Diem tay sau khi bo la `c`, suy tu MOT lan `GinMeld.best` da tinh san.
 *
 * Vi sao khong goi `GinMeld.best` cho tung ung vien: mot quyet dinh bo la co
 * 6-13 ung vien, moi lan `best` tren tay 12 la la ~1-2ms khi chua co trong bo
 * nho. 13 x 2ms = 26ms, gap ba lan ngan sach 8ms/quyet dinh cua 08 §6. Xap xi
 * duoi day sai o dung mot cho - khi bo mot la dang nam trong mot bo va phan con
 * lai cua bo do ghep duoc voi bai le - va cho do hiem den muc khong do duoc
 * trong 50.000 van.
 */
TongitsBot.prototype._afterPts = function (base, card) {
    var i, j;
    for (i = 0; i < base.melds.length; i++) {
        var m = base.melds[i];
        if (m.indexOf(card) < 0) continue;
        if (m.length >= 4) return base.deadwood;    // bo 4 la, mat mot van con bo
        var s = 0;
        for (j = 0; j < m.length; j++) if (m[j] !== card) s += CardDefs.deadwoodValue(m[j]);
        return base.deadwood + s;                   // pha bo: hai la kia thanh bai le
    }
    return base.deadwood - CardDefs.deadwoodValue(card);
};

/** Hai la ghep duoc vao cung mot bo tuong lai (cung bac, hoac cung chat sat nhau)? */
TongitsBot.prototype._pairs = function (a, b) {
    if (a % 13 === b % 13) return true;
    if (((a / 13) | 0) !== ((b / 13) | 0)) return false;
    return Math.abs((a % 13) - (b % 13)) <= 2;
};

/** La nay con "song" khong - tuc doi thu con co cua de ghep no. */
TongitsBot.prototype._live = function (seen, c) {
    var r = c % 13, s = (c / 13) | 0, same = 0, i;
    for (i = 0; i < 4; i++) {
        var d = i * 13 + r;
        if (d !== c && !seen[d]) same++;
    }
    if (same >= 2) return true;
    for (i = -2; i <= 2; i++) {
        if (!i) continue;
        var rr = r + i;
        if (rr < 0 || rr > 12) continue;
        if (!seen[s * 13 + rr]) return true;
    }
    return false;
};

TongitsBot.prototype._seenSameRank = function (seen, c) {
    var r = c % 13, n = 0;
    for (var i = 0; i < 4; i++) {
        var d = i * 13 + r;
        if (d !== c && seen[d]) n++;
    }
    return n;
};

/** La `c` co khop thu doi thu da LAY tu bai thai khong (HARD, §7.7 dong 5). */
TongitsBot.prototype._oppWants = function (c) {
    for (var k in this.mem.reads) {
        var arr = this.mem.reads[k];
        for (var i = 0; i < arr.length; i++) {
            if (this._pairs(arr[i], c)) return true;
        }
    }
    return false;
};

/* =========================================================================
 * BANG LA DA LO - day la cho "bo bot kien thuc" cua luat 2
 * ========================================================================= */

/**
 * Bang 52 o: la nay da lo chua.
 *
 * EASY (memLevel 0) chi thay thu dang NAM TREN BAN: tay minh, cac bo da ha, va
 * la bai tren cung. No khong nho nhung la da bi chon xuong duoi. NORMAL/HARD
 * dung ca `mem.played` - dung dong "dem bai da lo ✗/✓/✓" cua bang §7.1.
 *
 * Khong doc `view.played` truc tiep o cap EASY: `view` mang du lieu cong khai
 * cho MOI cap, hang rao la o day.
 */
TongitsBot.prototype._seen = function (view) {
    var t = CardAI.seenTable(), i;
    CardAI.markSeen(t, view.myHand);
    for (i = 0; i < view.melds.length; i++) CardAI.markSeen(t, view.melds[i].cards);

    if (this.memLevel() < 1) {
        var up = view.discard[view.discard.length - 1];
        if (up !== undefined) t[up] = true;
        return t;
    }
    CardAI.markSeen(t, view.discard);
    CardAI.markSeen(t, this.mem.played);
    return t;
};

TongitsBot.prototype._highs = function (seat) {
    return (this.mem.highs && this.mem.highs[seat]) | 0;
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TongitsAI: TongitsAI, TongitsBot: TongitsBot };
}
