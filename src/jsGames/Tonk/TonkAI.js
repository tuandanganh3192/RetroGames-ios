/**
 * Tonk - TonkAI.js - BOT BA CAP. Khong cham `cc` mot dong nao.
 *
 * File dat ten theo khuon GinRummy (GinAI.js chua lop GinBot); tai lieu 06 §6 goi
 * no la TonkBot.js. Giu ten file theo khuon va giu TEN LOP theo tai lieu: lop o
 * day ten `TonkBot`, dung chu tai lieu dung o §7. Doi ten file thi phai sua ca
 * cdn-parts.json lan tai lieu, ma khuon nhom bai la thu duoc doc nhieu hon.
 *
 * -- BON LUAT CUA 08-BOT-CHUNG, AP O DAY ------------------------------------
 *
 *  Luat 1 - `decide` chi nhan `view` do `TonkAI.viewFor` dung, va ham do di qua
 *     `CardBot.viewFor`. Bot khong bao gio cham `state.stock` hay tay nguoi khac.
 *     Ca `view.played` cung KHONG duoc dung truc tiep de dem bai: `played` la
 *     mang cong khai day du, dung no la EASY bong dem bai gioi bang HARD. Dem bai
 *     di qua `this.mem.played` do `observe` xay, va `observe` da bi `memLevel`
 *     chan san o CardBot.
 *
 *  Luat 2 - lam bot yeu di bang cach BOT TRI THUC, khong bang nuoc ngau nhien.
 *     EASY khong dem bai, khong uoc luong diem doi thu, khong biet ghep vao bo
 *     cua doi thu, va chi nho 4 la bai thai gan nhat (TonkBot.EASY_MEM).
 *
 *  Luat 3 - epsilon chi boc trong TOP-3 va chi sau khi da loc danh sach nuoc CAM
 *     (§7.5: khong bao gio bo mot la ghep thang duoc vao bo tren ban).
 *
 *  Luat 4 - `thinkDelay` khong nhin `this.level`, chi nhin LOAI quyet dinh.
 */

var TonkAI = {

    /**
     * View cua mot ghe. Them `spreads` vao view chuan cua CardBot.
     *
     * `CardBot.viewFor` chi biet truong `melds`, con Tonk goi bo tren ban la
     * `spreads` (06 §2 - mang phang dung chung). Sao chep sau bang JSON: bo tren
     * ban la du lieu CONG KHAI nhung bot khong duoc phep sua no.
     */
    viewFor: function (state, seat) {
        var v = CardBot.viewFor(state, seat);
        v.spreads = JSON.parse(JSON.stringify(state.spreads));
        return v;
    },

    /**
     * Diem trung binh cua mot la CHUA LO. Dung de uoc luong tay doi thu (§7.4).
     *
     * Ca bo bai la 85 diem moi chat, 340 diem chia 52 la = 6,54. Nhung con so do
     * lech dan trong van: bai nang (J/Q/K) hay bi bo xuong bai thai truoc, nen
     * phan chua lo nhe dan. Tinh lai theo bang `seen` chu khong hardcode 6,54.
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
     * Uoc luong diem tay cua ghe `s` tu BA MANH THONG TIN CONG KHAI (§7.4):
     * so la con tren tay, so lan da boc bai thai, va diem trung binh phan chua lo.
     *
     * Boc bai thai nhieu => bai dang gom duoc => diem thap hon trung binh. He so
     * EST_TAKE_DISCOUNT co y nho: day la suy doan, khong phai so do.
     */
    estOppPoints: function (view, s, avg) {
        var n = view.handCount[s];
        if (!n) return 0;
        var takes = (view.flags.takes && view.flags.takes[s]) || 0;
        // Moi vong da di qua la mot lan ho duoc boc va bo la nang nhat, nen tay
        // ho nhe dan. Khong co so hang nay thi mo hinh doan CAO hon that 3,4 diem
        // (do bang `node tools/tonk-sim.js --calib`), va mot uoc luong lech deu
        // mot chieu la bot drop sai thoi diem chu khong phai sai thinh thoang.
        var rounds = Math.floor((view.flags.turns || 0) / view.flags.nPlayers);
        var k = 1 - TonkDefs.EST_TAKE_DISCOUNT * takes - TonkDefs.EST_TURN_DISCOUNT * rounds;
        if (k < 0.35) k = 0.35;
        return Math.max(n, n * avg * k);  // moi la it nhat 1 diem (con A)
    },

    /**
     * P(diem tay ho > diem tay minh). Duong logistic quanh `est`.
     *
     * Khong dung phan phoi chuan: ham mu da du muot cho mot uoc luong tho, ma re
     * hon nhieu lan - ham nay chay 3 lan moi luot cua bot HARD.
     */
    pHigher: function (mine, est) {
        var sd = Math.max(TonkDefs.EST_SPREAD_MIN, TonkDefs.EST_SPREAD_K * est);
        return 1 / (1 + Math.exp(-(est - mine) / sd));
    }
};

/* -- lop bot --------------------------------------------------------------- */

function TonkBot(level, seed, persona) {
    CardBot.call(this, level, seed);
    this.persona = persona || null;
}
TonkBot.prototype = Object.create(CardBot.prototype);
TonkBot.prototype.constructor = TonkBot;

TonkBot.prototype.reset = function () {
    CardBot.prototype.reset.call(this);
};

/**
 * Ghi nhan mot su kien cong khai.
 *
 * `CardBot.observe` chi biet `event.card`, ma Tonk co su kien `spread` mang CA
 * MOT BO. Bo sot no la bot HARD dem thieu ba la moi lan co ai ha bo - loi im
 * lang, chi lam bot dot di.
 */
TonkBot.prototype.observe = function (view, ev) {
    CardBot.prototype.observe.call(this, view, ev);
    if (this.memLevel() < 1 || !ev) return;

    if (ev.cards) {
        for (var i = 0; i < ev.cards.length; i++) this.mem.played.push(ev.cards[i]);
    }

    // Chi HARD doc y do doi thu qua la ho lay tu bai thai (§7.1 dong 2).
    if (this.memLevel() >= 2 && ev.type === 'take_discard' && ev.seat !== view.seat) {
        var k = 's' + ev.seat;
        if (!this.mem.reads[k]) this.mem.reads[k] = [];
        this.mem.reads[k].push(ev.card);
    }
};

/* -- diem vao duy nhat ----------------------------------------------------- */

/** Tra `{ move, delayMs }`. */
TonkBot.prototype.decide = function (view, moves) {
    if (!moves || !moves.length) return null;
    if (view.flags.phase === 'PRE_DRAW') return this._preDraw(view, moves);
    return this._postDraw(view, moves);
};

/* -- pha truoc khi boc: drop hay boc, boc dau ------------------------------ */

TonkBot.prototype._preDraw = function (view, moves) {
    var i, drop = null, stock = null, disc = null;
    for (i = 0; i < moves.length; i++) {
        if (moves[i].t === 'DROP') drop = moves[i];
        else if (moves[i].t === 'DRAW_STOCK') stock = moves[i];
        else if (moves[i].t === 'DRAW_DISCARD') disc = moves[i];
    }

    if (drop && this._shouldDrop(view)) {
        return { move: drop, delayMs: this.thinkDelay(TonkDefs.CX_DROP) };
    }

    // KHONG dat epsilon o day, du day la mot pha co nhieu nuoc.
    //
    // Ly do da do o Gin Rummy (GinAI._draw): pha chi co hai lua chon thuc su
    // (noc / bai) thi "boc trong top-3" thoai hoa thanh "luon chon nuoc te hon",
    // va cap NORMAL tut han mot bac. Epsilon cua Tonk dat o pha BO LA, cho co
    // nam la de xep hang.
    if (!disc) return { move: stock, delayMs: this.thinkDelay(TonkDefs.CX_DRAW) };
    if (!stock) return { move: disc, delayMs: this.thinkDelay(TonkDefs.CX_DRAW) };

    var take = this._wantDiscard(view, disc.c);
    return { move: take ? disc : stock, delayMs: this.thinkDelay(TonkDefs.CX_DRAW) };
};

/**
 * Co drop khong (§7.4) - quyet dinh dat nhat cua ca game.
 *
 * EASY   : tay <= 5. Cung nhac, hay bi bat, hay bo lo.
 * NORMAL : tay <= 8 va khong doi thu nao da ha >= 2 bo.
 * HARD   : cong thuc EV.
 */
TonkBot.prototype._shouldDrop = function (view) {
    var mine = CardAI.deadwoodPoints(view.myHand);
    var n = view.flags.nPlayers;
    var i;

    if (this.level === 'EASY') return mine <= TonkDefs.DROP_EASY_MAX;

    if (this.level === 'NORMAL') {
        if (mine > TonkDefs.DROP_NORMAL_MAX) return false;
        for (i = 0; i < n; i++) {
            if (i === view.seat) continue;
            if (view.flags.spreadCount[i] >= TonkDefs.DROP_NORMAL_OPP_SPREADS) return false;
        }
        return true;
    }

    var seen = this._seenTable(view);
    var avg = TonkAI.avgUnseen(seen);

    // p_caught = 1 - TICH cua P(diem tay ho > diem tay minh) (§7.4).
    var safe = 1;
    for (i = 0; i < n; i++) {
        if (i === view.seat) continue;
        safe *= TonkAI.pHigher(mine, TonkAI.estOppPoints(view, i, avg));
    }
    var pCaught = 1 - safe;

    // §7.4 ghi `EV(drop) = (1-p)*stake - p*2*stake`. Cong thuc do dung cho ban
    // HAI NGUOI. Tren ban bon nguoi thi drop dung an stake tu CA BA nguoi thua,
    // con bi bat van chi tra 2 x stake - tuc la phan duoc gap ba lan phan mat.
    // Giu nguyen cong thuc cua tai lieu la HARD khong bao gio drop (do that:
    // 0 lan drop trong 200 van, ti le thang tut xuong duoi NORMAL). Nen nhan
    // phan duoc voi so nguoi thua.
    var stake = view.flags.stake;
    var losers = view.flags.nPlayers - 1;
    var evDrop = ((1 - pCaught) * losers * stake - pCaught * 2 * stake) * this.trait('aggression');

    var turnsLeft = Math.floor(view.stockLeft / n);
    if (turnsLeft > TonkDefs.WAIT_TURNS_CAP) turnsLeft = TonkDefs.WAIT_TURNS_CAP;
    var evWait = TonkDefs.WAIT_RATE * stake * turnsLeft * this.trait('hold');

    return evDrop > evWait;
};

/**
 * Lay la bai thai hay boc noc (§7.2).
 *
 * NORMAL/HARD lay khi: (a) hoan thanh ngay mot bo, (b) ghep duoc vao bo tren ban
 * (=> xa duoc ngay), (c) lam diem tay giam >= TAKE_GAIN_MIN.
 * EASY lay bat cu khi nao no khop bac hoac chat voi mot la trong tay - nghe hop
 * ly nhung no gom lung tung va thuong xuyen om bai nang.
 */
TonkBot.prototype._wantDiscard = function (view, top) {
    if (top < 0) return false;
    var hand = view.myHand, i;

    // (a) hoan thanh ngay mot bo
    var melds = CardAI.allMelds(hand.concat([top]));
    for (i = 0; i < melds.length; i++) {
        if (melds[i].indexOf(top) >= 0) return true;
    }

    // (b) ghep duoc vao bo tren ban. EASY khong biet nuoc nay (§7.1 dong 5), va
    // dung ra thi luat mustSpreadToHit cung chan neu no chua ha bo nao.
    if (this.level !== 'EASY' && this._hitTarget(view, top) >= 0) return true;

    if (this.level === 'EASY') {
        var tr = CardDefs.rankOf(top), ts = CardDefs.suitOf(top);
        for (i = 0; i < hand.length; i++) {
            if (CardDefs.rankOf(hand[i]) === tr || CardDefs.suitOf(hand[i]) === ts) return true;
        }
        return false;
    }

    // (c) lam diem tay giam bao nhieu: lay la nay roi bo la LE nang nhat.
    var loose = GinMeld.best(hand).loose;
    var worst = 0;
    for (i = 0; i < loose.length; i++) {
        var v = CardDefs.deadwoodValue(loose[i]);
        if (v > worst) worst = v;
    }
    var gain = worst - CardDefs.deadwoodValue(top);

    // §7.2 - dieu kien phu dinh cua HARD. Tai lieu ghi "khong lay la chi giup 2-3
    // diem khi co nguoi sap di het". Voi TAKE_GAIN_MIN = 6 thi cau do la dong
    // chet (2-3 da duoi nguong roi), nen dien dat lai thanh NANG NGUONG: lay la
    // bai la de lo minh dang gom gi, va luc co nguoi sap di het thi cai gia do
    // dat hon. Cung y, nhung co tac dung that.
    var need = TonkDefs.TAKE_GAIN_MIN;
    if (this.level === 'HARD' && this._someoneNearOut(view)) need += TonkDefs.TAKE_INFO_MAX;

    return gain >= need;
};

/* -- pha sau khi boc: ha bo, ghep, bo la ----------------------------------- */

TonkBot.prototype._postDraw = function (view, moves) {
    var hand = view.myHand, i, m;

    // 1. DI HET BAI - uu tien tuyet doi, khong can gat nao doi duoc.
    for (i = 0; i < moves.length; i++) {
        m = moves[i];
        if (m.t === 'SPREAD' && m.cards.length === hand.length) {
            return { move: m, delayMs: this.thinkDelay(TonkDefs.CX_SPREAD) };
        }
    }
    if (hand.length === 1) {
        for (i = 0; i < moves.length; i++) {
            if (moves[i].t === 'HIT') return { move: moves[i], delayMs: this.thinkDelay(TonkDefs.CX_SPREAD) };
        }
        for (i = 0; i < moves.length; i++) {
            if (moves[i].t === 'DISCARD') return { move: moves[i], delayMs: this.thinkDelay(TonkDefs.CX_DISCARD) };
        }
    }

    // 2. HA BO (§7.3)
    var sp = this._pickSpread(view, moves);
    if (sp) return { move: sp, delayMs: this.thinkDelay(TonkDefs.CX_SPREAD) };

    // 3. GHEP THEM
    var hit = this._pickHit(view, moves);
    if (hit) return { move: hit, delayMs: this.thinkDelay(TonkDefs.CX_SPREAD) };

    // 4. BO LA (§7.5)
    return this._pickDiscard(view, moves);
};

/**
 * Ha bo hay giu (§7.3). Tra nuoc SPREAD, hoac null neu quyet dinh giu.
 *
 * Ha bo la con dao hai luoi: giam diem tay cua minh (tot khi bi drop) nhung mo
 * duong cho doi thu ghep them de xa bai (xau). Day la nuoc nguoi choi gioi nhan
 * ra ngay va nghi "con bot nay biet choi".
 */
TonkBot.prototype._pickSpread = function (view, moves) {
    var i, best = null, bestV = -1;
    for (i = 0; i < moves.length; i++) {
        var m = moves[i];
        if (m.t !== 'SPREAD') continue;
        // Uu tien bo NHIEU LA truoc, roi toi bo NANG DIEM.
        var v = m.cards.length * 1000 + CardAI.deadwoodPoints(m.cards);
        if (v > bestV) { bestV = v; best = m; }
    }
    if (!best) return null;

    if (this.level === 'EASY') return best;      // co bo la ha ngay, luon luon

    var pts = CardAI.deadwoodPoints(view.myHand);

    if (this.level === 'NORMAL') {
        // Noc con day ma tay da nhe => dang cho tonk-out, giu bai lai.
        if (view.stockLeft > TonkDefs.HOLD_STOCK_MIN && pts <= TonkDefs.HOLD_PTS_MAX) return null;
        return best;
    }

    // HARD: dem xem ha ra thi doi thu co bao nhieu la CHUA LO ghep vao duoc.
    var left = view.myHand.length - best.cards.length;
    if (left > TonkDefs.NEAR_OUT_CARDS) {
        var feeders = this._feeders(view, best.cards);
        if (feeders >= Math.round(TonkDefs.HOLD_FEEDERS * this.trait('hold'))) return null;
    }
    return best;
};

/** So la CHUA LO co the ghep vao bo `cards` neu ha no ra ban. */
TonkBot.prototype._feeders = function (view, cards) {
    var seen = this._seenTable(view);
    var fake = { kind: GinMeld.isSet(cards) ? 'SET' : 'RUN', cards: cards.slice(), owner: view.seat };
    var n = 0;
    for (var c = 0; c < 52; c++) {
        if (seen[c]) continue;
        if (TonkState.canHitSpread(fake, c)) n++;
    }
    return n;
};

/**
 * Ghep them. Tra nuoc HIT hoac null.
 *
 * Ghep la nuoc hay nhat trong game (§1.4): xa bai cua minh ma khong cho doi thu
 * loi gi. Chon la NANG NHAT ghep duoc - da xa thi xa cho dang.
 *
 * EASY khong biet ghep vao bo cua DOI THU (§7.1 dong 5), chi ghep vao bo cua
 * chinh no.
 */
TonkBot.prototype._pickHit = function (view, moves) {
    var i, best = null, bestV = -1;
    for (i = 0; i < moves.length; i++) {
        var m = moves[i];
        if (m.t !== 'HIT') continue;
        if (this.level === 'EASY' && view.spreads[m.sp] && view.spreads[m.sp].owner !== view.seat) continue;
        var v = CardDefs.deadwoodValue(m.c);
        if (v > bestV) { bestV = v; best = m; }
    }
    return best;
};

/**
 * Bo la (§7.5). Diem cang THAP cang nen bo:
 *
 *   score = diemTayConLai
 *         + 0.6 x (so la trong tay dang "cho" la nay)
 *         + 4.0 x [la ghep thang duoc vao mot bo TREN BAN]
 *         + 3.0 x [la khop voi thu doi thu dang gom]      (chi HARD)
 *         - 0.5 x (so la cung bac da lo)
 *
 * QUY TAC TUYET DOI CHO CA BA CAP: khong bao gio bo mot la ghep thang duoc vao
 * bo dang co tren ban khi van con lua chon khac - ke ca EASY. Nuoc do khong phai
 * "choi yeu", no la CHOI SAI, va nguoi choi doc ra la game hong chu khong phai
 * bot de. Nen no duoc loc TRUOC khi epsilon cham vao danh sach.
 */
TonkBot.prototype._pickDiscard = function (view, moves) {
    var i, cand = [];
    for (i = 0; i < moves.length; i++) if (moves[i].t === 'DISCARD') cand.push(moves[i]);
    if (!cand.length) return null;

    // Danh sach nuoc CAM, loc truoc epsilon.
    var safe = [];
    for (i = 0; i < cand.length; i++) {
        if (this._hitTarget(view, cand[i].c) < 0) safe.push(cand[i]);
    }
    if (safe.length) cand = safe;

    var seen = this._seenTable(view);
    var hand = view.myHand;
    var scored = [];
    for (i = 0; i < cand.length; i++) {
        var c = cand[i].c;
        var s = cand[i].pts;
        s += TonkDefs.DISC_WAIT * CardAI.meldPotential(hand, c);
        if (this._hitTarget(view, c) >= 0) s += TonkDefs.DISC_FEEDS;
        if (this.level === 'HARD' && this._oppWants(c)) s += TonkDefs.DISC_OPP_READ;
        s -= TonkDefs.DISC_DEAD * this._seenSameRank(seen, c);
        // `pick` chon diem CAO nhat, cong thuc §7.5 chon diem THAP nhat.
        scored.push({ move: cand[i], score: -s });
    }

    return { move: this.pick(scored), delayMs: this.thinkDelay(TonkDefs.CX_DISCARD) };
};

/* -- tien ich -------------------------------------------------------------- */

/**
 * Bo `card` co ghep duoc vao mot bo tren ban khong. Tra CHI SO bo, hoac -1.
 *
 * Xet ca dieu kien "phai da ha bo roi moi duoc ghep": neu ghe nay chua ha bo nao
 * thi khong co bo nao la muc tieu ghep hop le, VA cung khong co nuoc nao nguy
 * hiem khi bo la - nhung la do van nguy hiem vi NGUOI KHAC ghep duoc. Nen o day
 * chi xet hinh hoc, khong xet quyen cua chinh minh.
 */
TonkBot.prototype._hitTarget = function (view, card) {
    for (var i = 0; i < view.spreads.length; i++) {
        if (TonkState.canHitSpread(view.spreads[i], card)) return i;
    }
    return -1;
};

/** Co ai sap di het bai khong - dem theo so la con tren tay. */
TonkBot.prototype._someoneNearOut = function (view) {
    for (var i = 0; i < view.flags.nPlayers; i++) {
        if (i === view.seat) continue;
        if (view.handCount[i] <= TonkDefs.NEAR_OUT_CARDS) return true;
    }
    return false;
};

/**
 * Bang 52 o cac la DA LO theo dung MUC TRI THUC cua cap do nay.
 *
 * Bai tren ban (bai thai + moi bo) thi ai cung thay, nen luon danh dau. Rieng
 * phan DEM BAI - la da tung lo roi lai bi ai do nhat len tay - moi di qua
 * `this.mem.played`, va `CardBot.observe` da chan san theo `memLevel`.
 *
 * EASY chi nho TonkBot.EASY_MEM la bai thai gan nhat. Nguoi choi that cung the:
 * khong ai nho het 20 la da di qua bai.
 */
TonkBot.prototype._seenTable = function (view) {
    var t = CardAI.seenTable(), i;
    CardAI.markSeen(t, view.myHand);
    for (i = 0; i < view.spreads.length; i++) CardAI.markSeen(t, view.spreads[i].cards);
    CardAI.markSeen(t, this._pile(view));
    if (this.memLevel() >= 1) CardAI.markSeen(t, this.mem.played);
    return t;
};

/** Phan bai thai bot nay THUC SU nho duoc. */
TonkBot.prototype._pile = function (view) {
    if (this.memLevel() >= 1) return view.discard;
    var n = view.discard.length;
    return view.discard.slice(Math.max(0, n - TonkBot.EASY_MEM));
};

/** So la cung bac voi `card` da lo. La "chet" thi bo an toan. */
TonkBot.prototype._seenSameRank = function (seen, card) {
    var r = CardDefs.rankOf(card), n = 0;
    for (var s = 0; s < 4; s++) {
        var id = s * 13 + r;
        if (id !== card && seen[id]) n++;
    }
    return n;
};

/**
 * La nay co khop voi thu doi thu dang gom khong (chi HARD, §7.5 so hang +3.0).
 *
 * Bang chung duy nhat duoc dung: nhung la doi thu DA LAY TU BAI THAI. Do la
 * thong tin cong khai va la suy luan chac chan nhat co the co trong Tonk - lay
 * la bai la tu khai bao minh dang gom gi.
 */
TonkBot.prototype._oppWants = function (card) {
    var r = CardDefs.rankOf(card), s = CardDefs.suitOf(card);
    for (var k in this.mem.reads) {
        if (!this.mem.reads.hasOwnProperty(k)) continue;
        var arr = this.mem.reads[k];
        for (var i = 0; i < arr.length; i++) {
            var c = arr[i];
            if (CardDefs.rankOf(c) === r) return true;
            if (CardDefs.suitOf(c) === s && Math.abs(CardDefs.rankOf(c) - r) <= 2) return true;
        }
    }
    return false;
};

// EASY chi nho ngan nay la bai thai gan nhat. Cung con so GinRummy dung.
TonkBot.EASY_MEM = 4;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TonkAI: TonkAI, TonkBot: TonkBot };
}
