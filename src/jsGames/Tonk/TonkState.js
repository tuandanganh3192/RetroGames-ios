/**
 * Tonk - TonkState.js - LUAT THUAN. Khong cham `cc` mot dong nao.
 *
 * Chia bai, kiem tra tonk luc chia, boc/ha bo/ghep/bo la, drop, showdown, chia
 * chip. Khong biet gi ve man hinh, khong biet gi ve bot.
 *
 * -- BON DIEU FILE NAY CUONG CHE, DUNG LAM LAI O TANG TREN --------------------
 *
 *  1. `legalMoves(seat)` la DANH SACH DAY DU VA DUY NHAT. Giao dien va bot deu
 *     chi duoc chon trong do. Ca luat "phai da ha bo roi moi duoc ghep", luat
 *     "khong duoc bo lai chinh la vua lay tu bai" va tam cong tac bien the o
 *     §1.7 deu nam o day, nen khong tang nao phai nho chung nua.
 *
 *  2. Noi dung NOC khong bao gio lot vao `history`. Su kien boc noc la
 *     `{type:'draw_stock', seat}` KHONG co truong `card` - vi `CardBot.observe`
 *     day thang `event.card` vao bo nho dem bai cua bot. Ghi la vao do la bot
 *     HARD bong biet ca noc, tuc la gian lan, va nguoi choi nhan ra.
 *
 *  3. `flags` chi chua thong tin CONG KHAI (pha, luot, chip, so bo da ha, ai da
 *     lay la gi tu bai thai). `CardBot.viewFor` be nguyen `flags` vao view, nen
 *     them mot truong bi mat vao do la mo dung cai cua ma CardBot.js dung len
 *     de bit.
 *
 *  4. `spreads` la MANG PHANG dung chung ca ban, khong phai mang-trong-mang theo
 *     nguoi (06 §2). Luat hit cho ghep vao bo cua BAT KY AI, nen bo thuoc ve
 *     BAN; `owner` chi con la du lieu thong ke. Chia theo nguoi la moi lan hit
 *     phai duyet hai tang chi so, va cai gia do tra o ca TonkTable lan TonkAI.
 */

function TonkState(seed, opts) {
    opts = opts || {};

    this.seed = seed | 0;
    this.rng = new CardRng(this.seed);

    // Sao chep tung cong tac chu khong giu tham chieu: sanh co the doi cai dat
    // giua hai tran, ma van dang chay thi phai giu nguyen bo luat da mo dau.
    this.rules = {};
    for (var k in TonkDefs.RULES) {
        if (!TonkDefs.RULES.hasOwnProperty(k)) continue;
        this.rules[k] = (opts.rules && opts.rules[k] !== undefined)
            ? opts.rules[k] : TonkDefs.RULES[k];
    }
    // Cong tac A cao dang bi khoa - xem TonkDefs.ACE_HIGH_LOCKED.
    if (TonkDefs.ACE_HIGH_LOCKED) this.rules.aceHighRun = false;

    this.nPlayers = opts.nPlayers || TonkDefs.PLAYERS_DEFAULT;
    if (this.nPlayers < TonkDefs.PLAYERS_MIN) this.nPlayers = TonkDefs.PLAYERS_MIN;
    if (this.nPlayers > TonkDefs.PLAYERS_MAX) this.nPlayers = TonkDefs.PLAYERS_MAX;

    this.stake = opts.stake || TonkDefs.STAKE_DEFAULT;
    this.matchHands = opts.matchHands || TonkDefs.MATCH_HANDS;

    /*
     * GOLD: cong tru cua tung ghe TRONG TRAN. Bat dau tu 0 va AM DUOC.
     *
     * 20/09 (anh chot): *"cong tru gold trong van theo muc cuoc"*. Truoc do moi
     * ghe duoc phat mot "von chip" ao (bot 1000, con nguoi choi thi lay thang
     * so coin trong vi) roi cuoi tran so xem ai nhieu chip hon. Hai ben khong
     * cung mot thu: ai cam hon 1000 coin la thang tran ngay tu luc chia bai
     * dau, con nguoi moi cam 300 coin thi khong bao gio thang noi. Bo han.
     *
     * Gio chi con MOT con so: mot ghe trong tran nay cong duoc bao nhieu. No
     * cung chinh la so coin ra vao vi cua nguoi choi (`TonkTable._tgCoinDelta`).
     */
    this.gold = [];
    for (var i = 0; i < this.nPlayers; i++) this.gold.push(0);

    // Coin THAT dang co cua ghe 0 - chi de CAT khoan phai tra (xem `_settle`).
    // Ban choi cap nhat moi khi vi doi (`TonkTable._tgGoldSync`).
    this.coins0 = opts.coins0 | 0;

    // Ghe 0 = nguoi choi. Nha chia mac dinh la ghe cuoi cung, nen nguoi choi
    // (ghe 0) di truoc o van dau - van dau cua mot tran nen mo bang mot quyet
    // dinh cua nguoi choi, khong phai bang mot luot cho.
    this.dealer = (opts.dealer === undefined) ? (this.nPlayers - 1) : (opts.dealer % this.nPlayers);

    this.handNo = 0;
    this.wins = [];
    for (i = 0; i < this.nPlayers; i++) this.wins.push(0);

    this.hands = [];
    this.spreads = [];
    this.stock = [];
    this.discard = [];
    this.history = [];
    this.flags = {};
    this.played = [];
    this.takenFromDiscard = [];

    this.result = null;
    this.phase = 'IDLE';

    this.newHand();
}

/* -- vong doi mot van ------------------------------------------------------ */

/**
 * Chia van moi roi xet tonk ngay (§1.2).
 *
 * Chia bang `slice` chu khong chia luan phien tung la cho tung nguoi: bo da xao
 * theo hat giong nen hai cach cho phan bo y het nhau, ma `slice` thi doc ra la
 * hieu ngay. Ai muon tai hien mot van chi can cung `seed`, cung `dealer` va cung
 * bo cong tac.
 */
TonkState.prototype.newHand = function () {
    this.handNo++;

    var d = this.rules.deal;
    var n = this.nPlayers;
    var deck = this.rng.deck();
    var i;

    this.hands = [];
    for (i = 0; i < n; i++) this.hands.push(deck.slice(i * d, (i + 1) * d));
    this.discard = [deck[n * d]];
    this.stock = deck.slice(n * d + 1);

    this.spreads = [];
    this.turn = (this.dealer + 1) % n;      // nguoi ben trai nha chia di truoc
    this.turns = 0;
    // 15/09 (anh chot): khoa drop la hinh phat cua RIENG NGUOI HA BO, khong phai
    // cua ca ban. `dropLock[seat]` = so luot CUA CHINH ghe do con phai cho.
    this.dropLock = [];
    for (i = 0; i < n; i++) this.dropLock.push(0);
    // 20/09 (anh chot): la VUA GHEP vao mot bo nam do cho den khi khoa cua CHU
    // BO giam mot nac - tuc het mot luot cua nguoi bi ghep. Danh dau song o
    // STATE chu khong phai o mot cai hen gio ben giao dien: `_syncSpreads`
    // dung lai toan bo sprite cua khu bo sau moi nuoc di, nen bat cu thu gi ve
    // len sprite ma khong co cho tua trong state deu bien mat o nuoc ke tiep.
    // (Y nhu `sapawCards` cua Tongits.)
    this.hitMark = [];
    this._spreadTurn = false;               // ghe dang di vua ha bo trong luot nay
    this.drewFrom = null;
    this.drewCard = -1;
    this.takes = [];
    for (i = 0; i < n; i++) this.takes.push(0);
    this.takenFromDiscard = [];
    this.result = null;

    this._seen = [];
    for (i = 0; i < 52; i++) this._seen.push(false);
    this.played = [];
    this._reveal([this.discard[0]]);

    this.history = [{ type: 'deal', up: this.discard[0] }];

    // §1.2 - xet ngay khi chia, truoc khi ai di nuoc nao.
    var tk = this._checkTonk();
    if (tk >= 0) {
        this.phase = 'PRE_DRAW';            // de _finishHand doc duoc turn hop le
        this.turn = tk;
        this._finishHand('TONK', [tk], -1);
        return;
    }

    this.phase = 'PRE_DRAW';
    this._syncFlags();
};

/**
 * Ai du dieu kien tonk luc chia. Tra ghe thang, hoac -1.
 *
 * Duyet BAT DAU TU nha chia + 1 va di theo chieu choi, vi §1.2 chot "hai nguoi
 * cung du dieu kien thi nguoi gan nha chia nhat theo chieu di thang". Duyet tu
 * ghe 0 la nguoi choi luon an loi - loi im lang, khong ai bao gio bao.
 */
TonkState.prototype._checkTonk = function () {
    for (var k = 0; k < this.nPlayers; k++) {
        var s = (this.dealer + 1 + k) % this.nPlayers;
        var p = this.handPoints(s);
        if (this.rules.tonkHigh && (p === 49 || p === 50)) return s;
        if (p <= this.rules.tonkLow) return s;
    }
    return -1;
};

/* -- tra cuu ------------------------------------------------------------- */

/** Diem cac la CON TREN TAY. La da ha xuong ban khong tinh (§1.5). */
TonkState.prototype.handPoints = function (seat) {
    return CardAI.deadwoodPoints(this.hands[seat]);
};

/** Ghe nay da ha duoc bo nao chua - dieu kien de duoc ghep them (§1.4). */
TonkState.prototype.hasSpread = function (seat) {
    for (var i = 0; i < this.spreads.length; i++) {
        if (this.spreads[i].owner === seat) return true;
    }
    return false;
};

TonkState.prototype.spreadCount = function (seat) {
    var n = 0;
    for (var i = 0; i < this.spreads.length; i++) if (this.spreads[i].owner === seat) n++;
    return n;
};

/**
 * La `card` co ghep duoc vao bo `sp` khong - PHAN THUAN HINH HOC, khong xet ai
 * so huu bo va ghe do da ha bo chua.
 *
 * Tach ra thanh ham TINH vi TonkAI chi co `view` chu khong co `state`, ma no van
 * phai tra loi dung cau hoi nay (§7.2 dieu kien b, §7.5 so hang +4.0). Hai ban
 * sao cua luat ghep la hai ban se lech nhau sau vai lan sua.
 *
 * Uy quyen cho `GinMeld.canExtend`: set chi nhan la THU TU cung bac, run noi hai
 * dau cung chat va khong vuot bien A/K. Dung dinh nghia trong 06 §2.
 */
TonkState.canHitSpread = function (sp, card) {
    return GinMeld.canExtend(sp.cards, card);
};

/** Ghe `seat` co duoc ghep la `card` vao bo so `idx` khong (§1.4, §2). */
TonkState.prototype.canHit = function (seat, card, idx) {
    var sp = this.spreads[idx];
    if (!sp) return false;
    if (this.rules.mustSpreadToHit && !this.hasSpread(seat)) return false;
    if (!this.rules.hitOpponent && sp.owner !== seat) return false;
    return TonkState.canHitSpread(sp, card);
};

/** La tren cung bai thai, -1 neu bai rong. */
TonkState.prototype.upcard = function () {
    return this.discard.length ? this.discard[this.discard.length - 1] : -1;
};

/* -- nuoc di hop le -------------------------------------------------------- */

/**
 * Moi nuoc ghe `seat` duoc di ngay luc nay. Ghe khong phai luot thi mang rong.
 *
 * Nuoc co dang:
 *   { t:'DROP' }                        ngua bai, so diem (§1.5b)
 *   { t:'DRAW_STOCK' }                  boc noc
 *   { t:'DRAW_DISCARD', c }             lay la tren bai thai
 *   { t:'SPREAD', cards:[...], kind }   ha mot bo moi xuong ban
 *   { t:'HIT', c, sp }                  ghep la c vao bo so sp
 *   { t:'DISCARD', c, pts }             bo la c, diem tay con lai pts
 *
 * `pts` gan san vao nuoc bo la vi ca bot lan giao dien deu can dung con so do
 * ngay sau day; tinh lai o tang tren la duyet tay bai them mot luot nua.
 */
/**
 * Vi sao ghe `seat` CHUA duoc drop luc nay (khong ke diem tay): '' = duoc,
 * 'FIRST' = chua het vong dau (luat "tu luot thu 2"), 'LOCK' = vua co nguoi ha
 * bo, con `dropLockLeft()` luot nua. Bot va giao dien cung doc mot cho.
 */
TonkState.prototype.dropBlock = function (seat) {
    if (this.turns < (TonkDefs.DROP_FROM_TURN - 1) * this.nPlayers) return 'FIRST';
    if (this.dropLockLeft(seat) > 0) return 'LOCK';
    return '';
};

/**
 * So luot CUA GHE `seat` con bi khoa drop sau khi CHINH ghe do ha bo (0 = khong
 * khoa). Ghe khac ha bo thi khong anh huong gi den ghe nay.
 *
 * `seat` bo trong = ghe dang toi luot (duong cu cua giao dien).
 */
TonkState.prototype.dropLockLeft = function (seat) {
    if (seat === undefined) seat = this.turn;
    return (this.dropLock && this.dropLock[seat] > 0) ? this.dropLock[seat] : 0;
};

TonkState.prototype.legalMoves = function (seat) {
    if (seat !== this.turn) return [];
    var i, j, out = [];
    var hand = this.hands[seat];

    if (this.phase === 'PRE_DRAW') {
        // §1.7 - tat dropAnytime thi chi drop duoc khi tay da nhe.
        // 14/09: them hai khoa DROP_FROM_TURN / DROP_LOCK_TURNS (xem dropBlock).
        if (!this.dropBlock(seat) &&
            (this.rules.dropAnytime || this.handPoints(seat) <= TonkDefs.DROP_TIGHT_MAX)) {
            out.push({ t: 'DROP' });
        }
        if (this.stock.length) out.push({ t: 'DRAW_STOCK' });
        if (this.discard.length) out.push({ t: 'DRAW_DISCARD', c: this.upcard() });
        return out;
    }

    if (this.phase !== 'POST_DRAW') return [];

    // -- ha bo moi ------------------------------------------------------
    var raw = CardAI.allMelds(hand);
    for (i = 0; i < raw.length; i++) {
        out.push({
            t: 'SPREAD',
            cards: raw[i].slice(),
            kind: GinMeld.isSet(raw[i]) ? 'SET' : 'RUN'
        });
    }

    // -- ghep them ------------------------------------------------------
    if (!(this.rules.mustSpreadToHit && !this.hasSpread(seat))) {
        for (i = 0; i < hand.length; i++) {
            for (j = 0; j < this.spreads.length; j++) {
                if (!this.rules.hitOpponent && this.spreads[j].owner !== seat) continue;
                if (TonkState.canHitSpread(this.spreads[j], hand[i])) {
                    out.push({ t: 'HIT', c: hand[i], sp: j });
                }
            }
        }
    }

    // -- bo la ----------------------------------------------------------
    //
    // CAM bo lai chinh la vua lay tu bai thai. Luat nay khong co trong 06 nhung
    // no la chot an toan bat buoc: lay la roi bo lai ngay la mot luot khong tieu
    // mot la noc nao, tuc la van co the chay mai. Xem them TonkDefs.TURN_CAP cho
    // vong lap hai buoc ma luat nay khong chan duoc.
    var banned = (this.drewFrom === 'discard') ? this.drewCard : -1;

    var discards = [];
    for (i = 0; i < hand.length; i++) {
        if (hand[i] === banned) continue;
        discards.push({
            t: 'DISCARD',
            c: hand[i],
            pts: this.handPoints(seat) - CardDefs.deadwoodValue(hand[i])
        });
    }

    // §1.7 - "lay la bai thai phai dung ngay". Chi siet khi THUC SU dung duoc:
    // siet vo dieu kien la co the khong con nuoc nao hop le, tuc la treo van.
    if (this.rules.mustUseDiscard && banned >= 0) {
        var forced = [];
        for (i = 0; i < out.length; i++) {
            var m = out[i];
            if (m.t === 'HIT' && m.c === banned) forced.push(m);
            else if (m.t === 'SPREAD' && m.cards.indexOf(banned) >= 0) forced.push(m);
        }
        if (forced.length) return forced;
    }

    out = out.concat(discards);

    // Chot cuoi: KHONG BAO GIO tra ve mang rong o pha POST_DRAW.
    //
    // Co dung mot duong di toi day: lay la X tu bai thai, ha/ghep het cac la khac
    // roi con moi X tren tay, ma X lai khong ghep duoc vao bo nao. Luc do khong
    // co nuoc ha, khong co nuoc ghep, va nuoc bo la duy nhat dang bi luat "khong
    // bo lai la vua lay" cam. Bo trong thi ban treo im - khong loi, khong log.
    // Luat chan vong lap phai chiu thua o day.
    if (!out.length && hand.length) {
        for (i = 0; i < hand.length; i++) {
            out.push({
                t: 'DISCARD',
                c: hand[i],
                pts: this.handPoints(seat) - CardDefs.deadwoodValue(hand[i])
            });
        }
    }

    return out;
};

/* -- di mot nuoc ----------------------------------------------------------- */

/**
 * Ap mot nuoc di. Tra ve SU KIEN CONG KHAI de tang tren dua vao `bot.observe`
 * cho MOI bot, ke ca bot vua di (08-BOT-CHUNG §3: bo sot la bo nho lech, loi im
 * lang, bot chi dot di ma khong ai biet vi sao).
 *
 * Khong kiem lai nuoc co hop le hay khong: ben goi da lay no tu `legalMoves`.
 */
TonkState.prototype.apply = function (move) {
    var seat = this.turn;
    var ev = null;
    var card, i;

    switch (move.t) {

        case 'DROP':
            ev = { type: 'drop', seat: seat };
            this.history.push(ev);
            this._showdown(seat);
            this._syncFlags();
            return ev;

        case 'DRAW_STOCK':
            card = this.stock.pop();
            this.hands[seat].push(card);
            this.drewFrom = 'stock';
            this.drewCard = card;
            this.phase = 'POST_DRAW';
            // KHONG co truong `card` - xem dieu 2 o dau file.
            ev = { type: 'draw_stock', seat: seat };
            break;

        case 'DRAW_DISCARD':
            card = this.discard.pop();
            this.hands[seat].push(card);
            this.drewFrom = 'discard';
            this.drewCard = card;
            this.takes[seat]++;
            this.takenFromDiscard.push({ seat: seat, card: card });
            this.phase = 'POST_DRAW';
            ev = { type: 'take_discard', seat: seat, card: card };
            break;

        case 'SPREAD':
            for (i = 0; i < move.cards.length; i++) this._pull(seat, move.cards[i]);
            this.spreads.push({ owner: seat, kind: move.kind, cards: move.cards.slice() });
            // 15/09 (anh chot): khoa DROP_LOCK_TURNS luot CUA CHINH NGUOI HA, dem
            // bang luot cua ghe do chu khong bang `turns` toan ban. Dem bang
            // `turns` thi tren ban 3-4 nguoi khoa het han truoc khi nguoi ha den
            // luot ke tiep, tuc luat khong con nghia gi.
            if (this.dropLock[seat] < TonkDefs.DROP_LOCK_TURNS) {
                this.dropLock[seat] = TonkDefs.DROP_LOCK_TURNS;
            }
            // Luot DANG di khong tinh vao so luot cho: `_endTurn` se bo qua mot lan.
            this._spreadTurn = true;
            this._reveal(move.cards);
            ev = { type: 'spread', seat: seat, cards: move.cards.slice(), kind: move.kind };
            break;

        case 'HIT':
            this._pull(seat, move.c);
            this._insertHit(this.spreads[move.sp], move.c);
            // Khoa drop khi GHEP LA: chi CHU BO chiu, +1 luot, tran o
            // DROP_LOCK_TURNS. Nguoi ghep khong anh huong gi.
            //
            // Duong di cua cho nay (de khong ai sua nguoc lai lan nua):
            //  - 17/09 em them khoa cho NGUOI GHEP, chep nguyen cau cua 'SPREAD'
            //    (dat lai = 3), de va loi "bot ghep mot la roi drop ngay luot
            //    sau";
            //  - 20/09 anh soi "minh hit 1 la vao bo ha cua bot... toi lai thay
            //    minh bi reset ve 3 do" - cai "dat lai = 3" xoa sach so luot da
            //    cho, va no ghi nham vao nguoi ghep;
            //  - 20/09 lan 2 (anh chot): "khi hit thi NGUOI BI HIT moi tang so
            //    lan khoa, nguoi hit ko bi anh huong gi".
            //
            // Luat doc lien mach: khoa drop la cai gia cua viec CO BAI NAM TREN
            // BAN. Bo cua ai dai ra thi nguoi do tra; nguoi ghep chi bot mot la
            // tren tay, khong dat them gi cua minh xuong ban.
            //
            // Ghep vao bo cua CHINH MINH thi chinh minh la chu bo, van +1.
            var own = this.spreads[move.sp] ? this.spreads[move.sp].owner : seat;
            this.dropLock[own] = Math.min(TonkDefs.DROP_LOCK_TURNS,
                                          (this.dropLock[own] | 0) + 1);
            this.hitMark.push(move.c);
            // `_spreadTurn` bao `_endTurn` KHONG tru mot luot cho cua ghe vua
            // di. Chi bat khi ghep vao bo CUA CHINH MINH: luc do minh la chu
            // bo, vua an +1 o tren, ma cuoi luot lai bi tru 1 thi thanh ra hoa,
            // tuc chu bo khong chiu gi ca.
            //
            // Ghep vao bo NGUOI KHAC thi KHONG bat: anh chot nguoi hit khong
            // anh huong gi, ma "khong anh huong" gom ca viec dong ho khoa cua
            // minh van phai chay binh thuong.
            if (own === seat) this._spreadTurn = true;
            this._reveal([move.c]);
            ev = { type: 'hit', seat: seat, card: move.c, sp: move.sp };
            break;

        case 'DISCARD':
            this._pull(seat, move.c);
            this.discard.push(move.c);
            this._reveal([move.c]);
            ev = { type: 'discard', seat: seat, card: move.c };
            break;

        default:
            return null;
    }

    this.history.push(ev);
    // Lich su CAT NGAN co chu y: no chi de bot vua vao giua van dung lai duoc boi
    // canh gan; tri nho dai han cua bot nam trong `bot.mem` do `observe` xay.
    if (this.history.length > TonkState.HISTORY_KEEP) this.history.shift();

    // §1.5a - ha/ghep het bai la thang ngay. Kiem NGAY SAU nuoc, truoc khi doi
    // luot: neu de vao `_endTurn` thi luot da nhay sang nguoi khac roi.
    if (this.hands[seat].length === 0) {
        this._finishHand('GO_OUT', [seat], -1);
        return ev;
    }

    if (move.t === 'DISCARD') this._endTurn();

    this._syncFlags();
    return ev;
};

/** Go dung mot la khoi tay. */
TonkState.prototype._pull = function (seat, card) {
    var h = this.hands[seat];
    for (var i = 0; i < h.length; i++) {
        if (h[i] === card) { h.splice(i, 1); return true; }
    }
    return false;
};

/**
 * Nhet la ghep vao dung cho trong bo.
 *
 * Set thi day vao cuoi cung duoc, nhung RUN thi phai giu thu tu bac tang dan:
 * `TonkState.canHitSpread` di qua `GinMeld.canExtend`, ham do doc hai dau bang
 * cach quet ca bo nen no khong ke thu tu - nhung TonkTable ve bo theo dung thu
 * tu mang. Day 2♥ vao sau 5♥ la tren ban hien ra `3♥4♥5♥2♥`.
 */
TonkState.prototype._insertHit = function (sp, card) {
    if (sp.kind === 'RUN') {
        var r = CardDefs.rankOf(card);
        if (r < CardDefs.rankOf(sp.cards[0])) sp.cards.unshift(card);
        else sp.cards.push(card);
    } else {
        sp.cards.push(card);
    }
};

/** Danh dau la da LO cong khai. Khong ghi trung. */
TonkState.prototype._reveal = function (cards) {
    for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        if (c < 0 || c > 51 || this._seen[c]) continue;
        this._seen[c] = true;
        this.played.push(c);
    }
};

/**
 * Sang luot ke tiep - hoac SHOWDOWN neu noc da can / cham tran luot.
 *
 * Kiem o day chu khong kiem trong `legalMoves`: `legalMoves` bi goi nhieu lan cho
 * cung mot trang thai (giao dien ve lai, bot can nhac), ma ket van la mot lan
 * chuyen pha - de trong ham bi goi lap la chia chip hai lan.
 */
TonkState.prototype._endTurn = function () {
    // Tru mot luot cho cua ghe VUA DI XONG. Luot ma chinh no ha bo thi khong tru
    // - nguoi ha phai cho du DROP_LOCK_TURNS luot SAU luot ha.
    var done = this.turn;
    if (this._spreadTurn) this._spreadTurn = false;
    else if (this.dropLock[done] > 0) {
        this.dropLock[done]--;
        // Khoa cua ghe nay vua tut mot nac => nhung la da ghep vao bo CUA NO
        // het han danh dau, tra ve mau that.
        this._clearHitMark(done);
    }

    this.turns++;
    this.drewFrom = null;
    this.drewCard = -1;
    this.turn = (this.turn + 1) % this.nPlayers;

    if (this.turns >= TonkDefs.TURN_CAP) { this._showdown(-1); return; }
    if (!this.stock.length) { this._showdown(-1); return; }  // §1.5c

    this.phase = 'PRE_DRAW';
};

/* -- ket van (§1.5, §1.6) -------------------------------------------------- */

/**
 * So diem toan ban. `dropper` >= 0 la co nguoi drop, -1 la het noc / cham tran.
 *
 * Ba duong ra khac nhau o CHO NAO PHAI TRA GAP DOI, khong khac o cach so diem -
 * nen chung mot ham, khong tach ba.
 */
TonkState.prototype._showdown = function (dropper) {
    var i, pts = [], lo = 1e9;
    for (i = 0; i < this.nPlayers; i++) {
        pts.push(this.handPoints(i));
        if (pts[i] < lo) lo = pts[i];
    }

    if (dropper < 0) {
        // §1.5c - het noc: thap nhat thang, hoa thi chia doi tien cuoc.
        var ws = [];
        for (i = 0; i < this.nPlayers; i++) if (pts[i] === lo) ws.push(i);
        this._finishHand('DECK_OUT', ws, -1, pts);
        return;
    }

    // §1.5b - nguoi drop chi thang khi THAP NHAT MOT MINH. Bang diem cung la bi
    // bat: day la ca co che can bang cua game, bo dau "=" di la drop thanh nuoc
    // mien phi va khong con ai choi tiep toi het noc.
    var caught = false;
    for (i = 0; i < this.nPlayers; i++) {
        if (i !== dropper && pts[i] <= pts[dropper]) { caught = true; break; }
    }

    if (!caught) {
        this._finishHand('DROP_WIN', [dropper], dropper, pts);
        return;
    }

    // Bi bat: nguoi drop thua TAT CA nhung nguoi con lai (anh chot 21/09) -
    // ai cung duoc nhan, khong chi nguoi thap diem nhat. `catcher` chi de bang
    // tong ket goi dung ten nguoi da bat.
    var winners = [], catcher = -1;
    for (i = 0; i < this.nPlayers; i++) {
        if (i === dropper) continue;
        winners.push(i);
        if (catcher < 0 || pts[i] < pts[catcher]) catcher = i;
    }
    this._finishHand('CAUGHT', winners, dropper, pts, catcher);
};

/**
 * Chot ket qua van, chia chip, xet het tran.
 *
 * `kind`: TONK | GO_OUT | DROP_WIN | CAUGHT | DECK_OUT
 */
TonkState.prototype._finishHand = function (kind, winners, dropper, pts, catcher) {
    var i;
    if (!pts) {
        pts = [];
        for (i = 0; i < this.nPlayers; i++) pts.push(this.handPoints(i));
    }

    // He so cuoc rieng cua tung nguoi thua - lay tu BANG CHI TRA (§1.6).
    // Khong con so nao viet chim trong ham nay: doi can bang thi sua TonkDefs.PAY.
    var P = TonkDefs.PAY;
    var base = (kind === 'DROP_WIN' || kind === 'CAUGHT') ? P.DROP : (P[kind] || 1);
    var mul = [];
    for (i = 0; i < this.nPlayers; i++) mul.push(base);
    // Bi bat drop: nguoi drop la NGUOI THUA DUY NHAT, tra P.DROP x cuoc cho TUNG
    // nguoi con lai. `_settle` gom mot pot roi chia deu cho `winners`, nen he so
    // cua nguoi drop = P.DROP x so nguoi duoc nhan.
    if (kind === 'CAUGHT' && dropper >= 0) mul[dropper] = P.DROP * winners.length;

    var hands = [];
    for (i = 0; i < this.nPlayers; i++) hands.push(this.hands[i].slice());

    var delta = this._settle(winners, mul);
    for (i = 0; i < winners.length; i++) this.wins[winners[i]]++;

    this.result = {
        type: kind,
        winners: winners.slice(),
        dropper: dropper,
        catcher: (catcher === undefined) ? -1 : catcher,
        points: pts,
        hands: hands,
        spreads: JSON.parse(JSON.stringify(this.spreads)),
        delta: delta,
        gold: this.gold.slice(),
        handNo: this.handNo
    };

    // Doi nha chia moi van, ke ca van tonk luc chia - Tonk khong co van huy.
    this.dealer = (this.dealer + 1) % this.nPlayers;

    // Tran ket DUY NHAT khi het so van. Khong con duong "co ghe sach chip" -
    // gold am duoc, va nguoi choi het coin thi bi chan ngay o cua vao van sau
    // (`TonkTable._tgBroke`), khong phai giua bang tong ket.
    this.phase = (this.handNo >= this.matchHands) ? 'MATCH_OVER' : 'HAND_OVER';
    this._syncFlags();
};

/**
 * Cong tru GOLD cua mot van. `mul[i]` la he so cuoc cua nguoi thua i.
 *
 * Rieng ghe 0 bi CAT theo so coin that dang co: no tra bang tien that, khong the
 * tra qua tui. Bot khong co tui nao de can - chung tra dung bang cuoc.
 *
 * Hoa nhieu nguoi thi chia deu, du le tra cho nguoi dau danh sach (thu tu danh
 * sach di theo chieu choi tu nha chia, nen no on dinh va tai hien duoc).
 */
TonkState.prototype._settle = function (winners, mul) {
    var i, delta = [], pot = 0;
    for (i = 0; i < this.nPlayers; i++) delta.push(0);
    if (!winners.length) return delta;

    for (i = 0; i < this.nPlayers; i++) {
        if (winners.indexOf(i) >= 0) continue;
        var owe = this.stake * mul[i];
        if (i === 0 && owe > this.coins0) owe = this.coins0;
        delta[i] = -owe;
        pot += owe;
    }

    var share = Math.floor(pot / winners.length);
    var rest = pot - share * winners.length;
    for (i = 0; i < winners.length; i++) {
        delta[winners[i]] += share + (i === 0 ? rest : 0);
    }

    for (i = 0; i < this.nPlayers; i++) this.gold[i] += delta[i];
    this.coins0 += delta[0];
    return delta;
};

/** Chu cua bo dang chua la `card` (-1 = la khong nam trong bo nao). */
TonkState.prototype.hitOwner = function (card) {
    for (var i = 0; i < this.spreads.length; i++) {
        if (this.spreads[i].cards.indexOf(card) >= 0) return this.spreads[i].owner;
    }
    return -1;
};

/** Go danh dau "vua ghep" cho moi la nam trong bo cua ghe `seat`. */
TonkState.prototype._clearHitMark = function (seat) {
    if (!this.hitMark || !this.hitMark.length) return;
    var out = [];
    for (var i = 0; i < this.hitMark.length; i++) {
        if (this.hitOwner(this.hitMark[i]) !== seat) out.push(this.hitMark[i]);
    }
    this.hitMark = out;
};

/* -- view cho bot ---------------------------------------------------------- */

/**
 * Dung lai `flags` - phan thong tin CONG KHAI ma `CardBot.viewFor` be vao view.
 *
 * Moi truong o day phai la thu mot nguoi ngoi canh ban cung thay: so bo moi ghe
 * da ha, so lan moi ghe da lay la bai, danh sach la da lay tu bai. `drewCard`
 * thi KHONG - khi boc tu noc thi khong ai thay la do, va bot tu biet la minh vua
 * boc vi no nam trong `myHand`.
 */
TonkState.prototype._syncFlags = function () {
    var i, sp = [], tk = [];
    for (i = 0; i < this.nPlayers; i++) { sp.push(this.spreadCount(i)); tk.push(this.takes[i]); }

    this.flags = {
        phase: this.phase,
        turn: this.turn,
        dealer: this.dealer,
        handNo: this.handNo,
        turns: this.turns,
        dropLock: this.dropLock.slice(),
        nPlayers: this.nPlayers,
        stake: this.stake,
        gold: this.gold.slice(),
        wins: this.wins.slice(),
        spreadCount: sp,
        takes: tk,
        taken: this.takenFromDiscard.slice(),
        matchHands: this.matchHands
    };
};

/* -- tien ich cho tang tren ------------------------------------------------ */

TonkState.prototype.isHandOver = function () {
    return this.phase === 'HAND_OVER' || this.phase === 'MATCH_OVER';
};

TonkState.prototype.isMatchOver = function () { return this.phase === 'MATCH_OVER'; };

/**
 * Chia van tiep. Goi khi phase la HAND_OVER; o MATCH_OVER thi khong lam gi -
 * nguoi choi phai bam PLAY AGAIN de dung tran moi, va do la cho chieu quang cao.
 */
TonkState.prototype.nextHand = function () {
    if (this.phase !== 'HAND_OVER') return false;
    this.newHand();
    return true;
};

// So su kien gan nhat giu trong `history`. 24 ~ mot vong ban 4 nguoi cong du.
TonkState.HISTORY_KEEP = 24;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TonkState: TonkState };
}
