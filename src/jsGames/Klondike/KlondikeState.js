/**
 * Klondike — TOÀN BỘ LUẬT. Không một dòng hiển thị.
 *
 * KHÔNG `cc`, KHÔNG `res`, KHÔNG node cocos. tools/klondike-solver.js nạp thẳng
 * file này dưới node để giải hai trăm nghìn ván. Viết luật hai lần — một bản cho
 * game, một bản cho bộ giải — là hai lần lệch nhau, và cái lệch ấy chỉ lộ ra khi
 * người chơi gặp ván "được đánh dấu thắng được" mà không thắng nổi.
 *
 * Phụ thuộc toàn cục: CardDefs, CardRng (CardKit/CardDefs.js), KlondikeDefs.
 * Dưới node thì tools/* gán chúng vào `global` trước khi require file này —
 * giống hệt cách CardBot.js đang làm.
 *
 * ── LÁ BÀI LÀ MỘT SỐ NGUYÊN 0..51 ─────────────────────────────────────────
 * id = chất*13 + hạng. Không phải object. Trạng thái bị nhân bản hàng nghìn lần
 * mỗi lượt tìm kiếm, mà rác object chính là con đường đã dẫn tới SIGSEGV ở
 * drawnode-ve-lai-moi-khung-lam-crash.
 */

var KlondikeState = function (seed, opts) {
    opts = opts || {};
    this.seed = seed | 0;
    this.drawCount = opts.drawCount === 3 ? 3 : 1;
    this.vegas = !!opts.vegas;
    this.deal(this.seed);
};

/* ------------------------------------------------------------------ chia bài */

/**
 * Chia ván. Cột i nhận i+1 lá, lá trên cùng ngửa, 24 lá còn lại vào nọc.
 *
 * `down` và `up` tách riêng chứ không dùng một mảng kèm cờ ngửa/úp: mọi phép
 * kiểm tra luật chỉ đụng `up`, và "lật một lá" gọn lại thành
 * `down.pop() -> up.push()`. Gộp chung là mỗi lần duyệt luật lại phải lọc cờ,
 * tức là mỗi nút trong bộ giải phải lọc lại — nhân với hai trăm nghìn nút.
 */
KlondikeState.prototype.deal = function (seed) {
    var D = KlondikeDefs;
    var rng = new CardRng(seed | 0);
    var deck = rng.deck();

    this.tableau = [];
    for (var c = 0; c < D.COLS; c++) this.tableau.push({ down: [], up: [] });

    var k = 0;
    for (var i = 0; i < D.COLS; i++) {
        for (var j = 0; j <= i; j++) {
            if (j === i) this.tableau[i].up.push(deck[k++]);
            else this.tableau[i].down.push(deck[k++]);
        }
    }

    this.stock = deck.slice(k);   // phần tử CUỐI là lá trên cùng của nọc
    this.waste = [];              // phần tử CUỐI là lá đang lật ngửa
    this.foundation = [[], [], [], []];

    this.score = this.vegas ? D.VEGAS.BUY_IN : 0;
    this.moves = 0;
    this.elapsed = 0;
    this.redeals = 0;
    this.history = [];
};

/* --------------------------------------------------------------- luật cơ bản */

/** Lá `card` đặt được lên nền thứ `f` không? Nền i chỉ nhận chất i. */
KlondikeState.prototype.canDropFoundation = function (card, f) {
    var pile = this.foundation[f];
    if (CardDefs.suitOf(card) !== f) return false;
    if (pile.length === 0) return CardDefs.rankOf(card) === 0;
    return CardDefs.rankOf(card) === CardDefs.rankOf(pile[pile.length - 1]) + 1;
};

/**
 * Lá `card` đặt được xuống cột `col` không?
 *
 * Cột trống CHỈ nhận K. Đây là luật hay bị bỏ sót nhất, và bỏ nó thì gần như
 * ván nào cũng thắng — game mất sạch độ khó mà không ai báo lỗi, vì "thắng
 * hoài" thì có ai đi báo.
 */
KlondikeState.prototype.canDropTableau = function (card, col) {
    var t = this.tableau[col];
    if (t.up.length === 0 && t.down.length === 0) return CardDefs.rankOf(card) === 12;
    if (t.up.length === 0) return false;   // còn lá úp thì phải lật trước
    var top = t.up[t.up.length - 1];
    return CardDefs.rankOf(card) === CardDefs.rankOf(top) - 1
        && CardDefs.isRed(card) !== CardDefs.isRed(top);
};

/** Đoạn up[k..] có phải một chồng giảm dần, xen kẽ màu không? */
KlondikeState.prototype.isValidRun = function (col, k) {
    var up = this.tableau[col].up;
    for (var i = k; i + 1 < up.length; i++) {
        if (CardDefs.rankOf(up[i + 1]) !== CardDefs.rankOf(up[i]) - 1) return false;
        if (CardDefs.isRed(up[i + 1]) === CardDefs.isRed(up[i])) return false;
    }
    return true;
};

/**
 * Lá này lên nền có AN TOÀN không: cả hai lá khác màu, kém một hạng, đã lên nền
 * cả rồi (5 cơ an toàn khi 4 bích và 4 nhép đã nằm trên nền).
 *
 * Đúng một luật này là ranh giới giữa bot biết chơi và bot ngu. Bot ngu đẩy hết
 * lên nền rồi tự khoá bàn vì không còn lá nào để xếp xen kẽ.
 */
KlondikeState.prototype.isSafeToFoundation = function (card) {
    var r = CardDefs.rankOf(card);
    if (r <= 1) return true;                 // A và 2 luôn an toàn
    var red = CardDefs.isRed(card);
    var need = r - 1;
    for (var s = 0; s < 4; s++) {
        if (CardDefs.isRed(s * 13) === red) continue;   // chỉ xét chất khác màu
        var pile = this.foundation[s];
        var have = pile.length === 0 ? -1 : CardDefs.rankOf(pile[pile.length - 1]);
        if (have < need) return false;
    }
    return true;
};

/* ----------------------------------------------------------- đọc/ghi vị trí */

KlondikeState.prototype._pileOf = function (loc) {
    var D = KlondikeDefs;
    if (loc === D.LOC_WASTE) return this.waste;
    if (loc === D.LOC_STOCK) return this.stock;
    if (loc >= D.LOC_FOUNDATION) return this.foundation[loc - D.LOC_FOUNDATION];
    return this.tableau[loc].up;
};

/** Lá trên cùng của một vị trí, hoặc -1 nếu rỗng. */
KlondikeState.prototype.topOf = function (loc) {
    var p = this._pileOf(loc);
    return p.length ? p[p.length - 1] : -1;
};

/* ------------------------------------------------------------- liệt kê nước */

/**
 * Mọi nước đi hợp lệ ở trạng thái hiện tại.
 *
 * Trả về object {from, to, n} thuần số. Bốc nọc và vòng lại cũng nằm trong đây
 * — bộ giải cần chúng, còn tầng hiển thị thì lọc bỏ nếu không muốn.
 */
KlondikeState.prototype.allMoves = function () {
    var D = KlondikeDefs, out = [], i, j, k;

    // 1. Cột -> nền (chỉ lá trên cùng)
    for (i = 0; i < D.COLS; i++) {
        var top = this.topOf(i);
        if (top < 0) continue;
        var f = CardDefs.suitOf(top);
        if (this.canDropFoundation(top, f)) out.push({ from: i, to: D.LOC_FOUNDATION + f, n: 1 });
    }

    // 2. Bãi thải -> nền / cột
    var w = this.topOf(D.LOC_WASTE);
    if (w >= 0) {
        var wf = CardDefs.suitOf(w);
        if (this.canDropFoundation(w, wf)) out.push({ from: D.LOC_WASTE, to: D.LOC_FOUNDATION + wf, n: 1 });
        for (j = 0; j < D.COLS; j++) {
            if (this.canDropTableau(w, j)) out.push({ from: D.LOC_WASTE, to: j, n: 1 });
        }
    }

    // 3. Cột -> cột. Mỗi hậu tố hợp lệ của `up` là một chồng dời được.
    for (i = 0; i < D.COLS; i++) {
        var up = this.tableau[i].up;
        for (k = 0; k < up.length; k++) {
            if (!this.isValidRun(i, k)) continue;
            var head = up[k], n = up.length - k;
            for (j = 0; j < D.COLS; j++) {
                if (j === i) continue;
                // Dời NGUYÊN cột sang một cột trống là nước vô nghĩa: bàn cờ y
                // hệt, chỉ đổi chỗ, và bộ giải sẽ đi tới đi lui mãi ở đó.
                if (k === 0 && this.tableau[i].down.length === 0
                    && this.tableau[j].up.length === 0
                    && this.tableau[j].down.length === 0) continue;
                if (this.canDropTableau(head, j)) out.push({ from: i, to: j, n: n });
            }
        }
    }

    // 4. Nền -> cột. Nước âm điểm, nhưng đôi khi là cách duy nhất gỡ kẹt.
    for (f = 0; f < 4; f++) {
        var fc = this.topOf(D.LOC_FOUNDATION + f);
        if (fc < 0) continue;
        for (j = 0; j < D.COLS; j++) {
            if (this.canDropTableau(fc, j)) out.push({ from: D.LOC_FOUNDATION + f, to: j, n: 1 });
        }
    }

    // 5. Bốc nọc / vòng lại
    if (this.stock.length > 0) {
        out.push({ from: D.LOC_STOCK, to: D.LOC_WASTE, n: Math.min(this.drawCount, this.stock.length) });
    } else if (this.waste.length > 0) {
        out.push({ from: D.LOC_WASTE, to: D.LOC_STOCK, n: this.waste.length });
    }

    return out;
};

/* --------------------------------------------------------------- đi và lùi */

KlondikeState.prototype._addScore = function (delta) {
    var before = this.score;
    var after = before + delta;
    if (!this.vegas && after < 0) after = 0;   // Standard chặn sàn 0; Vegas thì âm được
    this.score = after;
    return after - before;                     // GHI LẠI phần thực sự cộng, để undo trả đúng
};

/**
 * Thực hiện một nước. Trả về bản ghi undo, hoặc null nếu nước không hợp lệ.
 *
 * Bản ghi undo là SÁU SỐ NGUYÊN, không phải ảnh chụp bàn cờ.
 */
KlondikeState.prototype.apply = function (mv) {
    var D = KlondikeDefs, S = D.SCORE;
    var rec = { from: mv.from, to: mv.to, n: mv.n, flip: 0, scoreDelta: 0, stockCycled: 0 };
    var i;

    // Bốc nọc
    if (mv.from === D.LOC_STOCK) {
        var take = Math.min(this.drawCount, this.stock.length);
        if (take === 0) return null;
        for (i = 0; i < take; i++) this.waste.push(this.stock.pop());
        rec.n = take;
        this.moves++;
        this.history.push(rec);
        this._noteCode();
        return rec;
    }

    // Vòng lại: bãi thải úp ngược trở về nọc, GIỮ NGUYÊN THỨ TỰ.
    // Xáo lại ở đây là phá luôn ý nghĩa "ván này thắng được" lẫn nút undo.
    if (mv.from === D.LOC_WASTE && mv.to === D.LOC_STOCK) {
        if (this.stock.length > 0 || this.waste.length === 0) return null;
        rec.n = this.waste.length;
        while (this.waste.length) this.stock.push(this.waste.pop());
        this.redeals++;
        rec.stockCycled = 1;
        if (!this.vegas && this.drawCount === 1) rec.scoreDelta = this._addScore(S.REDEAL_DRAW1);
        this.moves++;
        this.history.push(rec);
        this._noteCode();
        return rec;
    }

    var src = this._pileOf(mv.from);
    if (src.length < mv.n) return null;
    var cards = src.slice(src.length - mv.n);
    var head = cards[0];

    if (mv.to >= D.LOC_FOUNDATION) {
        if (mv.n !== 1 || !this.canDropFoundation(head, mv.to - D.LOC_FOUNDATION)) return null;
    } else {
        if (!this.canDropTableau(head, mv.to)) return null;
        if (mv.from < D.LOC_WASTE && !this.isValidRun(mv.from, src.length - mv.n)) return null;
    }

    src.length -= mv.n;
    var dst = this._pileOf(mv.to);
    for (i = 0; i < cards.length; i++) dst.push(cards[i]);

    // Điểm
    var delta = 0;
    if (this.vegas) {
        if (mv.to >= D.LOC_FOUNDATION) delta += D.VEGAS.PER_CARD;
        else if (mv.from >= D.LOC_FOUNDATION) delta -= D.VEGAS.PER_CARD;
    } else {
        if (mv.to >= D.LOC_FOUNDATION) {
            delta += mv.from === D.LOC_WASTE ? S.WASTE_TO_FOUNDATION : S.TABLEAU_TO_FOUNDATION;
        } else if (mv.from === D.LOC_WASTE) {
            delta += S.WASTE_TO_TABLEAU;
        } else if (mv.from >= D.LOC_FOUNDATION) {
            delta += S.FOUNDATION_TO_TABLEAU;
        }
    }

    // Lật lá úp vừa lộ ra
    if (mv.from < D.LOC_WASTE) {
        var t = this.tableau[mv.from];
        if (t.up.length === 0 && t.down.length > 0) {
            t.up.push(t.down.pop());
            rec.flip = 1;
            if (!this.vegas) delta += S.FLIP;
        }
    }

    rec.scoreDelta = this._addScore(delta);
    this.moves++;
    this.history.push(rec);
    this._noteCode();
    return rec;
};

/** Ghi chu ky the bai hien tai vao so 24 muc gan nhat. Xem `_seenBefore`. */
KlondikeState.prototype._noteCode = function () {
    if (!this.trackRepeat) return;
    if (!this._recent) this._recent = [];
    this._recent.push(this.code());
    if (this._recent.length > 24) this._recent.shift();
};

/** Lùi một nước. Trả về true nếu có nước để lùi. */
KlondikeState.prototype.undo = function () {
    var D = KlondikeDefs;
    if (!this.history.length) return false;
    var rec = this.history.pop();
    var i;

    if (rec.from === D.LOC_STOCK) {
        for (i = 0; i < rec.n; i++) this.stock.push(this.waste.pop());
        this.moves--;
        return true;
    }

    if (rec.stockCycled) {
        while (this.stock.length) this.waste.push(this.stock.pop());
        this.redeals--;
        this.score -= rec.scoreDelta;
        this.moves--;
        return true;
    }

    // Trả lá úp về trước, nếu nước ấy có lật
    if (rec.flip) {
        var t = this.tableau[rec.from];
        t.down.push(t.up.pop());
    }

    var dst = this._pileOf(rec.to);
    var cards = dst.slice(dst.length - rec.n);
    dst.length -= rec.n;
    var src = this._pileOf(rec.from);
    for (i = 0; i < cards.length; i++) src.push(cards[i]);

    this.score -= rec.scoreDelta;
    this.moves--;
    return true;
};

/* ------------------------------------------------------------- trạng thái ván */

KlondikeState.prototype.isWon = function () {
    for (var f = 0; f < 4; f++) if (this.foundation[f].length !== 13) return false;
    return true;
};

/** Không còn lá úp và nọc/bãi đã rỗng: từ đây bấm một nút là xong ván. */
KlondikeState.prototype.isAutoReady = function () {
    if (this.stock.length || this.waste.length) return false;
    for (var i = 0; i < KlondikeDefs.COLS; i++) {
        if (this.tableau[i].down.length) return false;
    }
    return !this.isWon();
};

/**
 * Những lá có thể trở thành lá ngửa của bãi thải trong một vòng nọc đầy đủ.
 *
 * Ở chia 1 thì là tất cả. Ở chia 3 thì chỉ mỗi lá thứ ba — và vì vòng lại giữ
 * nguyên thứ tự, ranh giới ba lá lặp lại y hệt mọi vòng, nên duyệt hết vòng
 * hiện tại rồi thêm đúng một vòng chuẩn là đủ, không cần duyệt vô hạn.
 */
KlondikeState.prototype._reachableTops = function () {
    var stock = this.stock.slice(), waste = this.waste.slice(), seen = {}, out = [];
    var push = function (c) { if (c >= 0 && !seen[c]) { seen[c] = 1; out.push(c); } };
    var cycles = 0, guard = 0;

    push(waste.length ? waste[waste.length - 1] : -1);
    while (cycles < 2 && guard++ < 200) {
        if (stock.length) {
            var take = Math.min(this.drawCount, stock.length);
            for (var i = 0; i < take; i++) waste.push(stock.pop());
            push(waste[waste.length - 1]);
        } else {
            if (!waste.length) break;
            while (waste.length) stock.push(waste.pop());
            cycles++;
        }
    }
    return out;
};

/**
 * Bàn đã chết chưa.
 *
 * Phải TỰ PHÁT HIỆN, không được để người chơi ngồi bốc mãi rồi tự đoán. Bấm
 * nọc hai vòng không ra gì là lúc người ta thoát app, không phải lúc người ta
 * bấm "ván mới".
 */
KlondikeState.prototype.isStuck = function () {
    // 19/09 (anh: "chua detect duoc het nuoc, nhieu luc tao choi bi ket khong
    // the choi duoc nua").
    //
    // Ban cu hoi "con nuoc nao trong allMoves khong" va coi do la con song. Hai
    // lo:
    //   - `allMoves` LUON co nuoc KEO TU NEN XUONG COT ngay khi tren nen co mot
    //     la va duoi ban co cho nhan no. Tu luc con A dau tien len nen la game
    //     gan nhu khong bao gio bao ket nua, du ban da chet cung.
    //   - mot cu doi cho qua lai cung duoc tinh la con song mai mai.
    //
    // Nay do bang `_alive(2)`: con song khi con nuoc CO TIEN, hoac noc con cua,
    // hoac trong vong hai nuoc doi cho mo ra duoc mot trong hai thu do.
    return !this._alive(2, null);
};

/** Thưởng thời gian khi thắng (§1.5). Vegas không có. */
KlondikeState.prototype.timeBonus = function (seconds) {
    var S = KlondikeDefs.SCORE;
    if (this.vegas || seconds <= S.TIME_BONUS_MIN_SEC) return 0;
    return Math.floor(S.TIME_BONUS_NUM / seconds);
};

/* --------------------------------------------------------------------- gợi ý */

/**
 * NUOC DI CO TIEN, khong ke nuoc xoc di xoc lai.
 *
 * 19/09 (anh: "nhieu luc thay hint move 1 nhom cot A sang cot B roi hint thi
 * lai goi y move nhom do tu B sang A"). Goc cua chuyen do la tang du phong hom
 * qua: no tra ve NUOC DAU TIEN trong `allMoves()`, ma `allMoves()` liet ke ca
 * nhung cu doi cho thuan tuy. Doi mot chong tu A sang B khong lo them gi thi
 * ban co y nguyen, chi doi cho - va ngay sau do cu nguoc lai cung hop le, nen
 * lan bam sau game chi luon vao no.
 *
 * Dinh nghia "co tien" o Klondike chi co bay nhiu:
 *   - len nen: luon la tien, bai ve dich;
 *   - bai thai -> cot: bot mot la khoi bai thai;
 *   - cot -> cot ma LAT duoc mot la up: tien that su, la up la tien te cua game;
 *   - cot -> cot ma DON TRONG han mot cot, va co san K de lap: cot trong la tai
 *     nguyen quy nhat, nhung don trong ma khong co K de lap thi chi la bo di
 *     mot cho dat bai;
 *   - doi mot PHAN chong, de lo mot la MOI ma la do len nen duoc ngay.
 *
 * Moi thu khac la doi cho. Doi cho khong phai nuoc sai - doi khi no mo duong
 * that (bo con Q ra khoi con K de con K do nhan mot con Q khac) - nhung no
 * KHONG bao gio duoc dung lam loi khuyen dau tien, va do ket van phai nhin
 * truoc mot nuoc moi duoc phep noi "het nuoc".
 */
KlondikeState.prototype.usefulMoves = function () {
    var D = KlondikeDefs, out = [], mv = this.allMoves(), i, m;
    for (i = 0; i < mv.length; i++) {
        m = mv[i];
        if (m.from === D.LOC_STOCK || m.to === D.LOC_STOCK) continue;
        // Keo tu nen xuong cot: -15 diem va khong bao gio la "tien". No van hop
        // le de nguoi choi tu go ket, nhung khong tinh vao day.
        if (m.from >= D.LOC_FOUNDATION) continue;
        if (m.to >= D.LOC_FOUNDATION) { out.push(m); continue; }
        if (m.from === D.LOC_WASTE) { out.push(m); continue; }

        var t = this.tableau[m.from];
        if (t.up.length === m.n) {
            if (t.down.length > 0) { out.push(m); continue; }   // lat duoc la up
            // Don trong ca cot: chi tinh khi co K de lap vao.
            if (this._hasFreeKing(m.from)) out.push(m);
            continue;
        }
        // Doi mot phan chong: la vua lo ra co len nen duoc khong?
        var top = t.up[t.up.length - m.n - 1];
        if (this.canDropFoundation(top, CardDefs.suitOf(top))) out.push(m);
    }
    return out;
};

/**
 * Noc da chet chua: di het hai vong noc, co la nao dat duoc o dau khong?
 *
 * `_reachableTops` mo phong DUNG cach `apply` boc bai (pop tu cuoi mang nen va
 * do nguoc lai khi vong lai), nen o che do chia 3 no ra dung bo la thuc su cham
 * toi duoc - khong phai ca 24 la trong noc.
 */
KlondikeState.prototype.stockDead = function () {
    var D = KlondikeDefs, tops = this._reachableTops(), i, j;
    for (i = 0; i < tops.length; i++) {
        var c = tops[i];
        if (c < 0) continue;
        if (this.canDropFoundation(c, CardDefs.suitOf(c))) return false;
        for (j = 0; j < D.COLS; j++) if (this.canDropTableau(c, j)) return false;
    }
    return true;
};

/**
 * Chay thu mot nuoc roi tra ban ve y nguyen. Dung cho khau nhin truoc mot nuoc.
 *
 * Khong dung `apply` + `undo`: hai ham do con dong vao diem so, so nuoc di va
 * so nhat ky - mot phep DO khong duoc de lai dau vet nao tren van dang choi.
 */
KlondikeState.prototype._probe = function (m, fn) {
    var D = KlondikeDefs;
    var src = this._pileOf(m.from), dst = this._pileOf(m.to);
    var cards = src.slice(src.length - m.n), i;
    src.length -= m.n;
    for (i = 0; i < cards.length; i++) dst.push(cards[i]);

    var flipped = false;
    if (m.from < D.LOC_WASTE) {
        var t = this.tableau[m.from];
        if (t.up.length === 0 && t.down.length > 0) { t.up.push(t.down.pop()); flipped = true; }
    }

    var out = fn();

    if (flipped) { var t2 = this.tableau[m.from]; t2.down.push(t2.up.pop()); }
    dst.length -= m.n;
    for (i = 0; i < cards.length; i++) src.push(cards[i]);
    return out;
};

/**
 * Nuoc `m` co phai la cu LUI LAI cua mot nuoc vua di khong?
 *
 * Quet bon ban ghi gan nhat chu khong chi mot: mot vong lac A->B, C->D, B->A
 * van la lac. Ban ghi nao co `flip` thi ban co da doi that su tu do, nen tu day
 * tro ve truoc khong con tinh.
 */
/**
 * Da qua vi tri nay chua?
 *
 * 19/09 lan hai. Ban dau em chan lac bang cach bat "cu lui lai cua nuoc vua di"
 * - so khop from/to/n voi bon ban ghi gan nhat. Chay 240 van duoi node thi thay
 * no khong du: vong lac that su dai hon nhieu, kieu
 *
 *     1>3*9  1>11*1  11>4*1  ...  4>11*1  11>1*1  3>1*9
 *
 * tuc di mot vong sau nuoc roi ve dung cho cu. So khop tung nuoc thi khong bao
 * gio bat duoc nhung vong nhu vay, va bat sau hon nua thi thanh doan mo.
 *
 * Cach dung la nhin VI TRI chu khong nhin nuoc di: `code()` da la chu ky day du
 * cua mot the bai (nen + bay cot + noc + bai thai). Giu 24 chu ky gan nhat, roi
 * khi can nhac mot nuoc "doi cho", chay thu no va hoi "the nay minh da tung
 * dung chua". Tung roi thi bo qua.
 *
 * `trackRepeat` mac dinh TAT: `tools/klondike-solver.js` goi `apply` hang tram
 * nghin lan de cham hat giong, ma dung `code()` moi lan la dung mot chuoi 200
 * ky tu moi lan. Ban choi bat no len, bo giai thi khong.
 */
KlondikeState.prototype._seenBefore = function (c) {
    var r = this._recent;
    if (!r) return false;
    for (var i = 0; i < r.length; i++) if (r[i] === c) return true;
    return false;
};

/**
 * Ban con song khong, nhin truoc `depth` nuoc?
 *
 * Day la ham do DUY NHAT cho ca hai cau hoi "goi y con gi de noi khong" va "van
 * ket chua". Hai cho tu do lay hai bo dieu kien la hai cho noi khac nhau, va do
 * dung la loi anh gap: hint bao "boc noc" trong khi ban da chet, roi bang ket
 * van khong bao gio hien ra.
 *
 * `ban` la nuoc VUA CHAY THU. Cu lui lai cua no khong duoc tinh la "con cua":
 * keo mot la tu nen xuong cot bao gio cung mo ra it nhat mot nuoc co tien -
 * chinh la do di nguoc len nen - nen khong loai thi ham nay luon tra ve true.
 *
 * `depth` 2 la du: "bo con Q ra khoi con K de con K nhan mot con Q khac" la
 * chuoi hai nuoc, va do la chuoi dai nhat ma nguoi choi coi la hien nhien.
 * Nhin sau hon nua thi thanh bo giai, ma bo giai chay tren may la treo hinh.
 */
KlondikeState.prototype._alive = function (depth, ban) {
    var D = KlondikeDefs, i, m, self = this;
    if (!this.stockDead()) return true;

    var u = this.usefulMoves();
    for (i = 0; i < u.length; i++) {
        if (ban && u[i].from === ban.to && u[i].to === ban.from && u[i].n === ban.n) continue;
        return true;
    }
    if (depth <= 0) return false;

    var mv = this.allMoves();
    for (i = 0; i < mv.length; i++) {
        m = mv[i];
        if (m.from === D.LOC_STOCK || m.to === D.LOC_STOCK) continue;
        if (m.to >= D.LOC_FOUNDATION) continue;          // da xet o usefulMoves
        if (ban && m.from === ban.to && m.to === ban.from && m.n === ban.n) continue;
        var open = (function (mm) {
            return self._probe(mm, function () { return self._alive(depth - 1, mm); });
        })(m);
        if (open) return true;
    }
    return false;
};

/** Chay thu `m` roi hoi: the bai sau nuoc do da tung xuat hien chua? */
KlondikeState.prototype._repeats = function (m) {
    if (!this.trackRepeat) return false;
    var self = this;
    return this._probe(m, function () { return self._seenBefore(self.code()); });
};

/**
 * Nuoc di goi y, theo bac uu tien. null nghia la khong con gi de khuyen.
 *
 * Thu tu bac la thu tu cua NGUOI CHOI GIOI, khong phai thu tu trong `allMoves`:
 *
 *   1. lat duoc mot la up               - dong tien that cua Klondike
 *   2. don trong mot cot, co K de lap
 *   3. len nen, nhung chi khi AN TOAN   - day 5 co len khi 4 bich con up la tu
 *                                         tay khoa ban, ma game lai vua bao
 *                                         nguoi ta lam the
 *   4. bai thai -> cot                  - bot mot la khoi bai thai
 *   5. K vao cot trong
 *   6. doi mot phan chong de lo ra la len nen duoc ngay
 *   7. len nen du chua an toan          - van la bai ve dich
 *   8. boc noc, NEU noc con cua
 *   9. doi cho thuan tuy                - loi khuyen cuoi cung, va khong bao gio
 *                                         la cu lui lai cua nuoc vua di
 *  10. boc noc / vong lai
 *
 * `avoid(m) -> true` de tang hien thi loai them nuoc nao do.
 */
KlondikeState.prototype.hint = function (safeAware, avoid) {
    if (safeAware === undefined) safeAware = true;
    var D = KlondikeDefs, self = this;
    var mv = this.allMoves(), i;

    var isDraw = function (m) {
        return m.from === D.LOC_STOCK || (m.from === D.LOC_WASTE && m.to === D.LOC_STOCK);
    };

    // "Mo ra duoc cai gi" do bang `_alive` - cung ham ma `isStuck` dung, nen hai
    // cho khong bao gio noi khac nhau.
    var opens = function (m) {
        return self._probe(m, function () { return self._alive(1, m); });
    };

    /*
     * Cac BAC, theo thu tu cua nguoi choi gioi:
     *
     *   1. lat duoc mot la up               - dong tien that cua Klondike
     *   2. don trong mot cot, co K de lap
     *   3. len nen, nhung chi khi AN TOAN   - day 5 co len khi 4 bich con up la
     *                                         tu tay khoa ban, ma game lai vua
     *                                         bao nguoi ta lam the
     *   4. bai thai -> cot                  - bot mot la khoi bai thai
     *   5. K vao cot trong
     *   6. doi mot phan chong de lo ra la len nen duoc ngay
     *   7. len nen du chua an toan
     *   8. boc noc, NEU noc con cua
     *   9. doi cho thuan tuy, neu no mo duong
     *  10. keo mot la tu nen xuong, neu no mo duong
     */
    var TIER = [
        function (m) {      // 1
            if (m.from >= D.LOC_WASTE) return false;
            var t = self.tableau[m.from];
            return t.up.length === m.n && t.down.length > 0;
        },
        function (m) {      // 2
            if (m.from >= D.LOC_WASTE || m.to >= D.LOC_FOUNDATION) return false;
            var t = self.tableau[m.from];
            return t.up.length === m.n && t.down.length === 0 && self._hasFreeKing(m.from);
        },
        function (m) {      // 3
            if (m.to < D.LOC_FOUNDATION || m.from >= D.LOC_FOUNDATION) return false;
            return !safeAware || self.isSafeToFoundation(self.topOf(m.from));
        },
        function (m) {      // 4
            return m.from === D.LOC_WASTE && m.to < D.LOC_WASTE;
        },
        function (m) {      // 5
            if (m.to >= D.LOC_FOUNDATION) return false;
            var d = self.tableau[m.to];
            return d.up.length === 0 && d.down.length === 0;
        },
        function (m) {      // 6
            if (m.from >= D.LOC_WASTE || m.to >= D.LOC_FOUNDATION) return false;
            var t = self.tableau[m.from];
            if (t.up.length === m.n) return false;
            var top = t.up[t.up.length - m.n - 1];
            return self.canDropFoundation(top, CardDefs.suitOf(top));
        },
        function (m) {      // 7
            return m.to >= D.LOC_FOUNDATION && m.from < D.LOC_FOUNDATION;
        },
        null,               // 8: boc noc, xu ly rieng
        function (m) {      // 9
            return m.from < D.LOC_WASTE && m.to < D.LOC_FOUNDATION && opens(m);
        },
        function (m) {      // 10
            return m.from >= D.LOC_FOUNDATION && m.to < D.LOC_FOUNDATION && opens(m);
        }
    ];

    /**
     * Quet het cac bac mot luot.
     *
     * `noRepeat` bat thi bo qua moi nuoc dua ban ve mot THE BAI DA TUNG DUNG.
     * Bo loc nay phai phu LEN CA nhung bac sinh tien, khong chi may bac doi cho:
     * cap "keo la tu nen xuong roi day nguoc len nen" la mot vong lac hoan hao
     * ma ca hai nua deu la nuoc "co tien" theo moi dinh nghia hop ly - chi co
     * nhin vao the bai moi thay no quay ve cho cu.
     *
     * Mot nuoc that su tien len (lat la up, dua la moi len nen) khong bao gio
     * tao ra mot the bai da tung dung, nen bo loc nay khong cuop mat cua no.
     */
    // Cu lui lai NGAY cua nuoc vua di. Luot quet cuoi cung da bo bo loc vi tri
    // roi, nen day la cai chan cuoi cung con lai truoc kieu lac hai nhip
    // "keo xuong roi day nguoc len" o cuoi van.
    var last = this.history.length ? this.history[this.history.length - 1] : null;
    var isBackstep = function (m) {
        if (!last || last.flip || last.stockCycled) return false;
        return last.from === m.to && last.to === m.from && last.n === m.n;
    };

    // Mot luot bam HINT quet 10 bac x ~40 nuoc. `_repeats` phai chay thu nuoc
    // do va dung mot chuoi `code()` dai 200 ky tu, nen khong duoc hoi lai cung
    // mot nuoc muoi lan: nho ket qua trong mot lan goi.
    var memo = {};
    var repeats = function (m) {
        var k = m.from + '>' + m.to + '*' + m.n;
        if (memo[k] === undefined) memo[k] = self._repeats(m);
        return memo[k];
    };

    var scan = function (noRepeat, noBack) {
        for (var t = 0; t < TIER.length; t++) {
            if (!TIER[t]) {
                // Bac 8: boc noc, va chi khi boc ra con co cua.
                if (self.stockDead()) continue;
                for (var d = 0; d < mv.length; d++) if (mv[d].from === D.LOC_STOCK) return mv[d];
                for (d = 0; d < mv.length; d++) if (isDraw(mv[d])) return mv[d];
                continue;
            }
            for (var k = 0; k < mv.length; k++) {
                var m = mv[k];
                if (isDraw(m) || m.to === D.LOC_STOCK) continue;
                if (avoid && avoid(m)) continue;
                if (noBack && isBackstep(m)) continue;
                if (noRepeat && repeats(m)) continue;
                if (TIER[t](m)) return m;
            }
        }
        return null;
    };

    var out = scan(true, true);
    if (out) return out;

    // Bo loc "da di qua roi" la de tranh lac, khong phai de giau nuoc di. Neu
    // nuoc DUY NHAT con lai lai dung la nuoc dua ban ve mot the cu thi van phai
    // noi ra - im lang o day se thanh "hint bao het nuoc ma ban van con nuoc",
    // dung cai loi doi dau cua no.
    out = scan(false, true);
    if (out) return out;
    out = scan(false, false);
    if (out) return out;

    // Het that. Toi day `isStuck()` cung tra ve true - hai ham dung chung
    // `_alive` nen chung khong the noi khac nhau.
    return null;
};


/** Có con K nào đang chờ chỗ (trên bãi thải, hoặc nằm trên một lá úp)? */
KlondikeState.prototype._hasFreeKing = function (exceptCol) {
    var w = this.topOf(KlondikeDefs.LOC_WASTE);
    if (w >= 0 && CardDefs.rankOf(w) === 12) return true;
    for (var i = 0; i < KlondikeDefs.COLS; i++) {
        if (i === exceptCol) continue;
        var t = this.tableau[i];
        if (t.up.length && CardDefs.rankOf(t.up[0]) === 12 && t.down.length > 0) return true;
    }
    return false;
};

/* ------------------------------------------------------------- điểm cho BOT */

/**
 * Chấm điểm một nước (§12.1). Dùng chung cho nút AUTO, bàn demo và bộ giải.
 * `safeAware` = false là mức DỄ: không phải ngẫu nhiên, mà là THIỂN CẬN — thấy
 * gì lên nền nấy, rồi tự khoá bàn, đúng kiểu người mới chơi.
 */
KlondikeState.prototype.scoreMove = function (mv, safeAware) {
    var D = KlondikeDefs, W = D.BOT_W, s = 0;

    if (mv.from === D.LOC_STOCK || (mv.from === D.LOC_WASTE && mv.to === D.LOC_STOCK)) {
        return W.DRAW;
    }

    if (mv.from < D.LOC_WASTE) {
        var t = this.tableau[mv.from];
        if (t.up.length === mv.n) {
            if (t.down.length > 0) s += W.FLIP;
            else s += W.EMPTY_COL;
        }
    }

    if (mv.to >= D.LOC_FOUNDATION) {
        var card = this.topOf(mv.from);
        if (!safeAware || this.isSafeToFoundation(card)) s += W.FOUND_SAFE;
        else s += W.FOUND_NEEDED;
    } else {
        if (mv.from === D.LOC_WASTE) s += W.WASTE_TO_TABLEAU;
        if (mv.from >= D.LOC_FOUNDATION) s += W.FOUND_NEEDED;
        var d = this.tableau[mv.to];
        if (d.up.length === 0 && d.down.length === 0) s += W.KING_TO_EMPTY;
        else if (mv.from < D.LOC_WASTE && s === 0) s += W.SHUFFLE_RUN;
    }

    return s;
};

/* ------------------------------------------------------------- sao chép / mã */

/** Bản sao độc lập, KHÔNG kèm lịch sử undo (bộ giải không cần, mà nó nặng). */
KlondikeState.prototype.clone = function () {
    var c = Object.create(KlondikeState.prototype);
    c.seed = this.seed; c.drawCount = this.drawCount; c.vegas = this.vegas;
    c.score = this.score; c.moves = this.moves; c.elapsed = this.elapsed;
    c.redeals = this.redeals; c.history = [];
    c.stock = this.stock.slice();
    c.waste = this.waste.slice();
    c.foundation = [this.foundation[0].slice(), this.foundation[1].slice(),
                    this.foundation[2].slice(), this.foundation[3].slice()];
    c.tableau = [];
    for (var i = 0; i < this.tableau.length; i++) {
        c.tableau.push({ down: this.tableau[i].down.slice(), up: this.tableau[i].up.slice() });
    }
    return c;
};

/**
 * Mã hoá bàn cờ thành chuỗi để ghi nhớ trong bộ giải.
 *
 * Cột được SẮP XẾP trước khi nối: hai bàn chỉ khác nhau ở thứ tự cột là cùng
 * một bàn. Không sắp thì bộ giải đi lại cùng một thế cờ tới bảy giai thừa lần.
 */
KlondikeState.prototype.code = function () {
    var cols = [];
    for (var i = 0; i < this.tableau.length; i++) {
        var t = this.tableau[i];
        cols.push(t.down.length + ':' + t.up.join(','));
    }
    cols.sort();
    var f = [];
    for (i = 0; i < 4; i++) f.push(this.foundation[i].length);
    return f.join(',') + '|' + cols.join('/') + '|' + this.stock.join(',') + '|' + this.waste.join(',');
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { KlondikeState: KlondikeState };
}
