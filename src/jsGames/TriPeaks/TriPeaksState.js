/**
 * TriPeaks — TriPeaksState.js — TOÀN BỘ LUẬT. Không một dòng `cc`.
 *
 * ── VÌ SAO FILE NÀY PHẢI SẠCH `cc` ──────────────────────────────────────
 *
 * `tools/tripeaks-gen.js` require thẳng file này dưới node để dò 200 màn và
 * CHỨNG MINH từng màn có đường thắng. Công cụ sinh màn và game buộc phải chạy
 * ĐÚNG MỘT bộ luật; viết luật hai lần là hai lần lệch nhau, và cái giá đã trả
 * ở King Match (#420, #424 — bộ mô phỏng không cùng luật với game nên phải cân
 * lại hai lượt). Một dòng `cc.log` ở đây là công cụ sinh màn chết ngay.
 *
 * File này đọc các biến TOÀN CỤC `TriPeaksDefs`, `CardDefs`, `CardRng`,
 * `CardBot`. Dưới JSB chúng có sẵn (jsList nạp trước). Dưới node, công cụ phải
 * gán vào `global` TRƯỚC khi require file này — không dùng `require()` ở đây
 * được, vì JSB không có `require`.
 *
 * ── TRẠNG THÁI BÀN LÀ MỘT SỐ NGUYÊN ─────────────────────────────────────
 *
 * `this.gone` là BITMASK: bit i bật nghĩa là ô i đã bị lấy đi. Hình bàn lớn
 * nhất có 29 ô nên vừa khít 32 bit của phép toán bit trong JS.
 *
 * Không phải để tiết kiệm bộ nhớ — mà vì bộ dò đường thắng phải ghi nhớ hàng
 * trăm nghìn trạng thái đã xét. Khoá ghi nhớ dựng từ một số nguyên là một phép
 * nhân; dựng từ mảng bool là `join('')` tạo rác chuỗi mỗi nút. Rác dồn giữa
 * vòng dò chính là con đường đã làm sập game ở
 * `drawnode-ve-lai-moi-khung-lam-crash` (SIGSEGV, không log, không stack).
 *
 * Hệ quả: "lá đã ngửa chưa" KHÔNG được lưu ở đâu cả, nó SUY RA từ mask
 * (`isUp` = mọi lá che nó đã đi). Không có hai nguồn sự thật thì không có
 * chuyện lệch nhau sau undo.
 */

var TriPeaksState = function (cfg) {
    this.cfg = cfg || {};
    this.L = TriPeaksDefs.layout(this.cfg.layout | 0);
    TriPeaksState.prepare(this.L);
    this.reset();
};

/* ══════════════════════════════════════════════════════════════════════════
 * BẢNG MASK TÍNH SẴN THEO HÌNH BÀN
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Đổi COVERS/SIDES/PEAKS (mảng chỉ số, dễ đọc) sang mask (nhanh), gắn thẳng
 * vào object hình bàn và chỉ làm MỘT LẦN.
 *
 * Kiểm tra "lá i đã mở chưa" chạy vài nghìn lần mỗi nút dò đường. Dạng mask
 * biến nó thành một phép AND: `(mask & cm[i]) === cm[i]`. Dạng mảng là một
 * vòng lặp có nhánh — chậm hơn khoảng một bậc độ lớn ở đúng chỗ nóng nhất.
 */
TriPeaksState.prepare = function (L) {
    if (L._cm) return;
    var i, j, m;
    L._cm = [];   // mask các lá CHE lá i
    L._sm = [];   // mask hai lá KỀ NGANG lá i (dùng cho ổ khoá)
    for (i = 0; i < L.size; i++) {
        m = 0;
        for (j = 0; j < L.COVERS[i].length; j++) m |= (1 << L.COVERS[i][j]);
        L._cm.push(m);
        m = 0;
        for (j = 0; j < L.SIDES[i].length; j++) m |= (1 << L.SIDES[i][j]);
        L._sm.push(m);
    }
    L._pm = [];   // mask từng ngọn
    for (i = 0; i < L.PEAKS.length; i++) {
        m = 0;
        for (j = 0; j < L.PEAKS[i].length; j++) m |= (1 << L.PEAKS[i][j]);
        L._pm.push(m);
    }
    // Mask "bàn sạch". Không dùng (1<<size)-1 cho size=32 được, nhưng hình bàn
    // lớn nhất mới 29 ô nên còn dư — vẫn cộng dồn cho khỏi phải nhớ giới hạn.
    L._full = 0;
    for (i = 0; i < L.size; i++) L._full |= (1 << i);
};

/* ══════════════════════════════════════════════════════════════════════════
 * CHIA BÀI
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Chia bài từ hạt giống. KHÔNG Math.random() — cả nhóm bài đi qua CardRng.
 *
 * Không lưu 52 lá vào dữ liệu màn mà lưu HẠT GIỐNG: 200 màn × 52 số là ~30 KB
 * tải về mỗi lần mở game, còn hạt giống thì đúng một số. Đổi lại: hàm này là
 * hợp đồng — sửa thứ tự chia ở đây là 200 màn đã kiểm chứng thành 200 màn khác,
 * ngưỡng sao sai hết. Muốn sửa thì phải sinh lại TriPeaksLevels.js.
 *
 * Thứ tự: `size` lá đầu vào bàn theo chỉ số ô, rồi `stock` lá vào nọc, rồi
 * ĐÚNG MỘT lá làm gốc bãi thải.
 */
TriPeaksState.prototype.reset = function () {
    var L = this.L, cfg = this.cfg;
    var d = new CardRng(cfg.seed | 0).deck();

    var ns = Math.min(cfg.stock | 0, TriPeaksDefs.maxStock(cfg.layout | 0));
    if (ns < 1) ns = 1;

    this.slotCard = d.slice(0, L.size);
    this.stock = d.slice(L.size, L.size + ns);
    this.waste = [d[L.size + ns]];

    // Ổ khoá: mask thay vì mảng, vì `isFree` kiểm nó ở mọi nút dò đường.
    this.lockMask = 0;
    var lk = cfg.locks || [];
    for (var i = 0; i < lk.length; i++) this.lockMask |= (1 << lk[i]);

    this.gone = 0;
    this.stockPos = 0;      // chỉ số lá NỌC sẽ lật tiếp
    this.streak = 0;
    this.score = 0;
    this.peakGot = 0;       // mask ngọn ĐÃ trả thưởng (đừng trả hai lần)
    this.bonusDone = false; // đã cộng thưởng thắng chưa
    this.undoStack = [];
    this.undoFree = TriPeaksDefs.UNDO_FREE;
    this.moved = false;     // đã đi nước nào chưa — CardTable.canLeaveFreely đọc
    this.wildOn = false;    // lá bãi hiện tại là joker
};

/* ══════════════════════════════════════════════════════════════════════════
 * ĐỌC TRẠNG THÁI
 * ════════════════════════════════════════════════════════════════════════ */

TriPeaksState.prototype.isGone = function (i) { return ((this.gone >>> i) & 1) === 1; };

TriPeaksState.prototype.isLocked = function (i) { return ((this.lockMask >>> i) & 1) === 1; };

/** Không còn lá nào che ô i ⇒ lá đó NGỬA. Suy ra, không lưu. */
TriPeaksState.prototype.isUp = function (i) {
    var m = this.L._cm[i];
    return (this.gone & m) === m;
};

/**
 * Ô i CHƠI ĐƯỢC chưa (chưa tính chuyện có ăn được lá bãi hay không).
 *
 * Ổ khoá mở khi ĐÃ dọn hết lá che VÀ hết cả hai lá kề ngang. Chọn luật kề
 * ngang chứ không phải "xem quảng cáo để mở" vì nó KIỂM CHỨNG ĐƯỢC: bộ dò
 * đường thắng vẫn chứng minh được màn có lời giải. Khoá kiểu ngẫu nhiên hay
 * khoá phải trả tiền thì không chứng minh được gì, và màn khoá cứng là màn
 * người chơi xoá app.
 *
 * KÈM RÀNG BUỘC: công cụ sinh màn không được đặt hai ổ khoá KỀ NHAU — hai lá
 * chờ nhau là chết vĩnh viễn. `TriPeaksState.pickLocks` cưỡng chế chuyện đó.
 */
TriPeaksState.prototype.isFree = function (i) {
    if (this.isGone(i)) return false;
    if (!this.isUp(i)) return false;
    if (!this.isLocked(i)) return true;
    var s = this.L._sm[i];
    return (this.gone & s) === s;
};

TriPeaksState.prototype.top = function () {
    return this.wildOn ? TriPeaksDefs.WILD : this.waste[this.waste.length - 1];
};

TriPeaksState.prototype.stockLeft = function () { return this.stock.length - this.stockPos; };

TriPeaksState.prototype.remaining = function () {
    var n = 0;
    for (var i = 0; i < this.L.size; i++) if (!this.isGone(i)) n++;
    return n;
};

/**
 * Lá `card` có ăn được lá bãi `topCard` không.
 *
 * Chênh 1 bậc, HOẶC chênh 12 bậc — chênh 12 là cặp A-K vòng lại. Không viết
 * modulo cho đẹp: `(a-b+13)%13` cũng ra đúng nhưng đọc lên không thấy được là
 * luật chỉ có hai trường hợp, và người sửa sau sẽ tưởng vòng lặp rộng hơn.
 */
TriPeaksState.match = function (card, topCard) {
    if (topCard === TriPeaksDefs.WILD) return true;
    if (card === undefined || topCard === undefined) return false;
    var d = CardDefs.rankOf(card) - CardDefs.rankOf(topCard);
    if (d < 0) d = -d;
    return d === 1 || d === 12;
};

TriPeaksState.prototype.canPlay = function (i) {
    return this.isFree(i) && TriPeaksState.match(this.slotCard[i], this.top());
};

/** Mọi nước hợp lệ. `{ kind:'play', slot:i }` hoặc `{ kind:'draw' }`. */
TriPeaksState.prototype.moves = function () {
    var out = [];
    for (var i = 0; i < this.L.size; i++) if (this.canPlay(i)) out.push({ kind: 'play', slot: i });
    if (this.stockLeft() > 0) out.push({ kind: 'draw' });
    return out;
};

TriPeaksState.prototype.isWon = function () { return this.gone === this.L._full; };

TriPeaksState.prototype.isLost = function () {
    if (this.isWon()) return false;
    if (this.stockLeft() > 0) return false;
    for (var i = 0; i < this.L.size; i++) if (this.canPlay(i)) return false;
    return true;
};

/** Số ngọn đã dọn trọn. Bảng tổng kết đọc để in "2/3 PEAKS". */
TriPeaksState.prototype.peaksCleared = function () {
    var n = 0, pm = this.L._pm;
    for (var p = 0; p < pm.length; p++) if ((this.gone & pm[p]) === pm[p]) n++;
    return n;
};

/**
 * Số ô sẽ NGỬA RA nếu lấy lá i đi ngay bây giờ.
 *
 * Đây là số hạng nặng thứ hai trong công thức chấm điểm của bot (02 §10.1) và
 * cũng là thứ nút GỢI Ý dùng để chọn nước "mở nhiều nhất". Lưu ý nó chỉ đếm ô
 * mà lá i là lá CHE CUỐI CÙNG — lá kia đã đi rồi. Đếm cả ô còn lá khác che là
 * bot sẽ thích những nước chẳng mở gì.
 */
TriPeaksState.prototype.opens = function (i) {
    var after = this.gone | (1 << i), n = 0, L = this.L;
    // COVERS[k] là danh sách lá CHE ô k. Ô mà lá i đang che là những ô k có i
    // nằm trong COVERS[k] — tức quan hệ ngược. Quét ngược một lần thay vì dựng
    // thêm bảng nghịch đảo: hình bàn nhiều nhất 29 ô, rẻ hơn là nhớ hai bảng
    // rồi có ngày quên cập nhật một cái.
    for (var k = 0; k < L.size; k++) {
        if ((after >>> k) & 1) continue;
        var m = L._cm[k];
        if (!(m & (1 << i))) continue;           // i không che k
        if ((after & m) === m) n++;              // sau nước này k mới ngửa
    }
    return n;
};

/* ══════════════════════════════════════════════════════════════════════════
 * ĐI NƯỚC
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Thưởng ngọn: trả 500 NGAY KHI ngọn vừa sạch, không dồn tới bảng tổng kết.
 *
 * Cố ý: phản hồi tức thì là thứ dạy luật nhanh nhất. Người chơi dọn xong ngọn
 * giữa, thấy +500 nảy lên, lần sau tự khắc chơi theo ngọn thay vì bốc bừa.
 */
TriPeaksState.prototype._awardPeaks = function () {
    var pm = this.L._pm, got = 0;
    for (var p = 0; p < pm.length; p++) {
        if ((this.peakGot >>> p) & 1) continue;
        if ((this.gone & pm[p]) === pm[p]) {
            this.peakGot |= (1 << p);
            this.score += TriPeaksDefs.SC_PEAK;
            got++;
        }
    }
    return got;
};

/**
 * Lấy lá ở ô i. Trả về bản ghi kết quả để TriPeaksBoard biết phải diễn cảnh gì.
 *
 * `opened` là danh sách ô VỪA ngửa ra, để bàn chỉ lật đúng những lá đó chứ
 * không quét lại 28 sprite mỗi nước.
 */
TriPeaksState.prototype.play = function (i) {
    if (!this.canPlay(i)) return null;

    this.undoStack.push({
        kind: 'play', slot: i, gone: this.gone, streak: this.streak,
        score: this.score, peakGot: this.peakGot, wild: this.wildOn,
        wasteLen: this.waste.length
    });

    var before = this.gone;
    this.gone |= (1 << i);
    this.waste.push(this.slotCard[i]);
    this.wildOn = false;            // joker chỉ ăn được đúng một lá
    this.streak++;
    var gain = this.streak * TriPeaksDefs.SC_STEP;
    this.score += gain;
    var peaks = this._awardPeaks();
    this.moved = true;

    var opened = [];
    for (var k = 0; k < this.L.size; k++) {
        if ((this.gone >>> k) & 1) continue;
        var m = this.L._cm[k];
        if ((before & m) === m) continue;        // đã ngửa từ trước
        if ((this.gone & m) === m) opened.push(k);
    }
    return { card: this.slotCard[i], gain: gain, streak: this.streak,
             peaks: peaks, opened: opened };
};

/**
 * Bấm nọc. Cắt dây VÀ trừ 50.
 *
 * Phải đau cả hai đằng. Chỉ cắt dây thôi thì ở thế bí người chơi bấm nọc vô
 * tội vạ — mà nọc là tài nguyên duy nhất quyết định thắng thua, tiêu nó không
 * mất gì là xoá luôn phần tính toán của game. Điểm kẹp sàn ở 0: số âm trên HUD
 * đọc như game bị lỗi.
 */
TriPeaksState.prototype.draw = function () {
    if (this.stockLeft() <= 0) return null;

    this.undoStack.push({
        kind: 'draw', gone: this.gone, streak: this.streak, score: this.score,
        peakGot: this.peakGot, wild: this.wildOn, wasteLen: this.waste.length
    });

    var c = this.stock[this.stockPos++];
    this.waste.push(c);
    this.wildOn = false;
    this.streak = 0;
    this.score = Math.max(0, this.score + TriPeaksDefs.SC_DRAW);
    this.moved = true;
    return { card: c };
};

/**
 * Cộng thưởng thắng. Gọi ĐÚNG MỘT LẦN, ngay trước khi mở bảng tổng kết.
 *
 * Nọc còn thừa được thưởng 100/lá: đó là thứ khiến người chơi thi nhau chơi
 * TIẾT KIỆM nọc thay vì bốc cạn cho xong. Không có khoản này thì ba sao chỉ
 * còn phụ thuộc độ dài dây, và mọi màn chơi giống nhau.
 */
TriPeaksState.prototype.finish = function () {
    if (this.bonusDone || !this.isWon()) return 0;
    this.bonusDone = true;
    var b = TriPeaksDefs.SC_CLEAR + this.stockLeft() * TriPeaksDefs.SC_LEFTOVER;
    this.score += b;
    return b;
};

/* ══════════════════════════════════════════════════════════════════════════
 * UNDO
 * ════════════════════════════════════════════════════════════════════════ */

TriPeaksState.prototype.canUndo = function () { return this.undoStack.length > 0; };

/**
 * Lùi một nước. Trả về `{ kind, slot }` để bàn biết phải bay lá về đâu.
 *
 * Chép nguyên `gone/streak/score/peakGot` từ bản ghi chứ không tính lùi. Tính
 * lùi ("trừ streak*100") sai ngay ở nước đã trả thưởng ngọn, và sai kiểu im
 * lặng: điểm lệch 500, không ai thấy tới lúc so bảng xếp hạng.
 *
 * Nọc thì lùi được bằng `stockPos--` vì mảng `stock` không bao giờ bị cắt —
 * lá đã lật vẫn nằm nguyên chỗ cũ, chỉ có con trỏ đi qua.
 */
TriPeaksState.prototype.undo = function () {
    if (!this.undoStack.length) return null;
    var u = this.undoStack.pop();
    this.gone = u.gone;
    this.streak = u.streak;
    this.score = u.score;
    this.peakGot = u.peakGot;
    this.wildOn = u.wild;
    this.waste.length = u.wasteLen;
    if (u.kind === 'draw') this.stockPos--;
    return u;
};

/* ══════════════════════════════════════════════════════════════════════════
 * VẬT PHẨM
 * ════════════════════════════════════════════════════════════════════════ */

/** Joker: lá bãi hiện tại ăn được mọi lá, dùng xong là hết. */
TriPeaksState.prototype.useWild = function () {
    this.undoStack.push({
        kind: 'wild', gone: this.gone, streak: this.streak, score: this.score,
        peakGot: this.peakGot, wild: this.wildOn, wasteLen: this.waste.length
    });
    this.wildOn = true;
    return true;
};

/**
 * Xáo lại phần nọc CHƯA lật.
 *
 * Chỉ xáo từ `stockPos` trở đi. Xáo cả mảng là đổi luôn lịch sử những lá đã
 * lật, và undo sau đó sẽ dựng lại một bãi thải không có thật.
 *
 * Không đẩy vào undoStack: cho lùi một nước xáo là cho người chơi xáo-lùi-xáo
 * để bốc thứ tự nọc như ý — vừa mất hết ý nghĩa của vật phẩm 100 coin, vừa
 * mở cửa hậu phá cân bằng. Bàn phải XOÁ undoStack sau khi xáo.
 */
TriPeaksState.prototype.useShuffle = function (seed) {
    if (this.stockLeft() <= 1) return false;
    var rest = this.stock.slice(this.stockPos);
    new CardRng(seed | 0).shuffle(rest);
    for (var i = 0; i < rest.length; i++) this.stock[this.stockPos + i] = rest[i];
    this.undoStack.length = 0;
    return true;
};

/**
 * "+5 NỌC": lấy 5 lá ĐÃ CHÔN dưới bãi thải, xáo lên rồi nhét vào nọc.
 *
 * Không thể phát lá mới: 52 lá đã chia hết (bàn + nọc + 1 lá gốc bãi). Lấy từ
 * đáy bãi là cách duy nhất giữ được mô hình "một lá = một số 0..51" mà cả
 * CardKit bám vào — thêm lá thứ 53 là mọi `CardDefs.code()` trả "??".
 *
 * KHÔNG lấy lá trên cùng của bãi: đó là lá đang quyết định nước đi kế tiếp.
 * Trả về số lá thật sự thêm được, có thể là 0 (bãi còn quá mỏng, thường chỉ
 * xảy ra nếu bấm ngay đầu ván — chấp nhận, vật phẩm này dành cho lúc bí ở cuối).
 */
TriPeaksState.prototype.addStock = function (n, seed) {
    var take = Math.min(n | 0, this.waste.length - 1);
    if (take <= 0) return 0;
    var got = this.waste.splice(0, take);
    new CardRng(seed | 0).shuffle(got);
    // Nhét vào ĐẦU phần chưa lật để dùng được ngay, không phải chờ hết nọc cũ.
    var args = [this.stockPos, 0].concat(got);
    this.stock.splice.apply(this.stock, args);
    this.undoStack.length = 0;
    return take;
};

/* ══════════════════════════════════════════════════════════════════════════
 * SAO
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Sao theo NGƯỠNG TÍNH SẴN của từng màn, không theo một mốc chung.
 *
 * Điểm tối đa mỗi màn lệch nhau cả nghìn (bàn 24 lá và bàn 29 lá, nọc 23 và
 * nọc 16). Một mốc chung nghĩa là màn ít lá thì ba sao cho không, màn nhiều lá
 * thì ba sao bất khả. Ngưỡng nằm trong TriPeaksLevels.js, tính từ điểm tối ưu
 * mà bộ dò đường tìm được: 55% ra hai sao, 80% ra ba sao (02 §7).
 */
TriPeaksState.stars = function (score, lv) {
    if (!lv) return 0;
    if (score >= lv.s3) return 3;
    if (score >= lv.s2) return 2;
    return score > 0 ? 1 : 0;
};

/* ══════════════════════════════════════════════════════════════════════════
 * BOT / NÚT AUTO — CHỈ NHÌN THẤY NHỮNG GÌ NGƯỜI CHƠI THẤY
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Chấm điểm mọi nước theo công thức 02 §10.1, rồi để CardBot.pick bốc.
 *
 * ĐIỀU KIỆN KHÔNG ĐƯỢC PHÁ: hàm này chỉ đọc
 *   • `slotCard[i]` của những ô ĐÃ NGỬA (isUp) — người chơi cũng thấy đúng thế,
 *   • cấu trúc bàn (tầng, quan hệ che) — vốn công khai,
 *   • bãi thải và SỐ LƯỢNG nọc còn lại.
 * KHÔNG đọc `slotCard` của ô còn úp, KHÔNG đọc `stock[]`. Đó là luật 1 của
 * 08-BOT-CHUNG, và ở game solitaire nó còn quan trọng hơn: nút AUTO đi một
 * nước mà người chơi không thể tự suy ra thì họ đọc ra ngay là game gian.
 *
 * Nhớ bài theo `CardBot.MEM`: cấp 0 không nhớ, cấp 1 đếm lá đã hiện để biết
 * còn bao nhiêu "bạn" của mỗi bậc, cấp 2 thêm một bước nhìn trước xem nước này
 * có nối được dây hay không.
 */
TriPeaksState.prototype.scoreMoves = function (bot) {
    var L = this.L, out = [], i;
    var mem = bot ? bot.memLevel() : 2;
    var used = null;

    if (mem >= 1) {
        // ĐẾM BÀI ĐÃ CHÔN. Chỉ đếm lá nằm trên BÃI THẢI — lá đã vào bãi là lá
        // tiêu rồi, không bao giờ ăn được nữa. Lá đang ngửa trên BÀN thì ngược
        // lại: nó vẫn là bạn tiềm năng, đếm nó vào "đã tiêu" là suy luận ngược.
        //
        // Đây đúng là việc "nhớ bài" của người chơi giỏi: bãi cao dần, nhớ được
        // bậc nào đã cạn thì biết lá nào sắp thành lá chết.
        used = [0,0,0,0,0,0,0,0,0,0,0,0,0];
        for (i = 0; i < this.waste.length; i++) used[CardDefs.rankOf(this.waste[i])]++;
    }

    for (i = 0; i < L.size; i++) {
        if (!this.canPlay(i)) continue;
        var card = this.slotCard[i];
        var s = TriPeaksDefs.SC_STEP * (this.streak + 1)
              + 70 * this.opens(i)
              + 30 * (L.tiers - 1 - L.ROW[i]);          // lá tầng cao đáng hơn

        // Dọn trọn một ngọn: cộng thẳng, vì 500 điểm thật nằm ở đó.
        var pm = L._pm, after = this.gone | (1 << i);
        for (var p = 0; p < pm.length; p++) {
            if (((this.peakGot >>> p) & 1) === 0 && (after & pm[p]) === pm[p]) s += 50;
        }

        if (mem >= 1) {
            // Bậc ±1 còn bao nhiêu lá CHƯA bị chôn. Ít bạn còn lại nghĩa là lá
            // này sắp thành lá chết — đánh nó trước, để lá còn nhiều bạn lại
            // sau. Đây là chỗ duy nhất "nhớ bài" đổi được thành nước đi.
            var r = CardDefs.rankOf(card);
            var left = 8 - used[(r + 12) % 13] - used[(r + 1) % 13];
            s += 10 * (8 - left);
        }

        if (mem >= 2) {
            // Một bước nhìn trước: sau nước này còn lá nào ăn tiếp không. Dây
            // dài là toàn bộ điểm của game, giữ dây đáng hơn mở thêm một ô.
            if (this._chainAlive(i, card)) s += 60;
        }

        out.push({ move: { kind: 'play', slot: i }, score: s });
    }

    if (this.stockLeft() > 0) {
        // −200 theo tài liệu: bấm nọc luôn là nước cuối bảng, nhưng vẫn có mặt
        // để bot không đứng im khi bàn bí.
        out.push({ move: { kind: 'draw' }, score: -200 });
    }
    return out;
};

/**
 * Sau khi lấy lá ở ô `i`, còn lá nào ĂN TIẾP được không.
 *
 * Chỉ xét những ô ĐÃ NGỬA TỪ TRƯỚC nước này. Ô vừa được nước này lật lên thì
 * người chơi CHƯA thấy mặt — bot nhìn vào đó là ăn gian, và ăn gian kiểu này
 * lộ ngay: nút AUTO sẽ đi những nước không giải thích được, người chơi kết
 * luận game gian rồi mọi ván thua sau đó đều quy về đó. Không cứu được
 * (08-BOT-CHUNG luật 1).
 */
TriPeaksState.prototype._chainAlive = function (i, card) {
    var L = this.L, before = this.gone, after = before | (1 << i);
    for (var k = 0; k < L.size; k++) {
        if ((after >>> k) & 1) continue;
        var m = L._cm[k];
        if ((before & m) !== m) continue;        // trước nước này còn úp ⇒ không nhìn
        if (this.isLocked(k)) { var sm = L._sm[k]; if ((after & sm) !== sm) continue; }
        if (TriPeaksState.match(this.slotCard[k], card)) return true;
    }
    return false;
};

/** Nước bot/AUTO chọn. `bot` là CardBot; thiếu bot thì coi như HARD. */
TriPeaksState.prototype.botMove = function (bot) {
    var scored = this.scoreMoves(bot);
    if (!scored.length) return null;
    if (!bot) {
        scored.sort(function (a, b) { return b.score - a.score; });
        return scored[0].move;
    }
    return bot.pick(scored);
};

/**
 * Nút GỢI Ý. Luôn là nước TỐT NHẤT theo tầm nhìn người chơi, không epsilon.
 *
 * Cố tình không trả nước bấm nọc: người chơi bấm HINT là đang muốn biết "còn
 * nước nào không", chỉ vào nọc là câu trả lời vô nghĩa.
 */
TriPeaksState.prototype.hint = function () {
    var scored = this.scoreMoves(null).filter(function (s) { return s.move.kind === 'play'; });
    if (!scored.length) return -1;
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored[0].move.slot;
};

/* ══════════════════════════════════════════════════════════════════════════
 * BỘ DÒ ĐƯỜNG THẮNG — CHỈ CHẠY TRONG tools/tripeaks-gen.js
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Màn này có thắng được không, và thắng đẹp nhất được bao nhiêu điểm.
 *
 * ── VÌ SAO BỘ NÀY BIẾT HẾT BÀI, MÀ BOT THÌ KHÔNG ────────────────────────
 *
 * Nó KHÔNG BAO GIỜ chạy lúc chơi. Nhiệm vụ duy nhất của nó là trả lời hai câu
 * hỏi ngoại tuyến: "màn này có lời giải chưa?" và "điểm tối đa là bao nhiêu?".
 * Câu thứ hai là gốc của ngưỡng hai/ba sao — không có nó thì ngưỡng sao chỉ là
 * số bốc ra, và người chơi sẽ gặp màn mà ba sao là bất khả.
 *
 * Nút AUTO trong game KHÔNG dùng bộ này (xem `botMove`): nó biết cả lá úp lẫn
 * thứ tự nọc, đi những nước người chơi không thể tự suy ra.
 *
 * ── NGÂN SÁCH NÚT ───────────────────────────────────────────────────────
 *
 * Cây nước đi của TriPeaks nổ theo hàm mũ. Không có `budget` thì một màn xấu
 * treo công cụ sinh màn vô hạn. Hết ngân sách ⇒ `capped: true`, và công cụ coi
 * hạt giống đó là KHÔNG DÙNG ĐƯỢC thay vì đoán bừa.
 *
 * Khoá ghi nhớ: (mask, vị trí nọc, lá bãi). Nội dung bãi phía dưới không ảnh
 * hưởng gì tới tương lai — chỉ lá trên cùng quyết định nước hợp lệ, và lá đã
 * chôn không bao giờ quay lại (vật phẩm "+5 nọc" không có mặt trong bộ dò).
 *
 * ── HAI LƯỢT, TÁCH RỜI NHAU CÓ CHỦ Ý ────────────────────────────────────
 *
 * `wantBest = false` chỉ chạy lượt 1 ("có thắng được không"). Lượt 2 ("điểm
 * tối ưu") đắt gấp khoảng mười lần vì khoá ghi nhớ phải thêm chiều `streak`.
 * Công cụ sinh màn thử tới gần trăm hạt giống mỗi màn nhưng chỉ cần điểm tối
 * ưu của ĐÚNG MỘT hạt giống được chọn — chạy cả hai lượt cho mọi hạt giống là
 * lãng phí 99% thời gian ở lượt đắt nhất.
 */
TriPeaksState.solve = function (cfg, budget, wantBest) {
    var L = TriPeaksDefs.layout(cfg.layout | 0);
    TriPeaksState.prepare(L);

    var st = new TriPeaksState(cfg);
    var card = st.slotCard, stock = st.stock, ns = stock.length;
    var lockMask = st.lockMask, full = L._full, cm = L._cm, sm = L._sm, pm = L._pm;
    var size = L.size;
    var cap = budget || 120000;
    var nodes = 0, capped = false;

    // Bảng nghịch đảo "lá i che những ô nào" — dùng để xếp thứ tự thử nước.
    var under = new Int32Array(size);
    var i, j;
    for (i = 0; i < size; i++) {
        for (j = 0; j < L.COVERS[i].length; j++) under[L.COVERS[i][j]]++;
    }

    // Bậc của từng lá, tra sẵn: `CardDefs.rankOf` là một phép chia lấy dư, gọi
    // nó vài triệu lần trong vòng dò thì đáng để đổi bằng một mảng 29 phần tử.
    var rank = new Int32Array(size);
    for (i = 0; i < size; i++) rank[i] = CardDefs.rankOf(card[i]);

    /**
     * Mask các ô CHƠI ĐƯỢC ứng với một mask "đã đi", CÓ ĐỆM.
     *
     * Hàm này từng là chỗ ngốn thời gian nhất: nó O(29) và bị gọi ở mọi nút,
     * mà rất nhiều nút CHUNG mask (khác nhau ở vị trí nọc / lá bãi / dây). Đệm
     * theo mask cắt hẳn phần lặp đó — đo được 272 ms/bàn xuống còn vài chục.
     */
    var fmCache = new Map();
    function freeMask(mask) {
        var hit = fmCache.get(mask);
        if (hit !== undefined) return hit;
        var out = 0;
        for (var k = 0; k < size; k++) {
            if ((mask >>> k) & 1) continue;
            if ((mask & cm[k]) !== cm[k]) continue;
            if ((lockMask >>> k) & 1) { if ((mask & sm[k]) !== sm[k]) continue; }
            out |= (1 << k);
        }
        fmCache.set(mask, out);
        return out;
    }

    /* ── LƯỢT 1: có lời giải hay không ────────────────────────────────── */

    var seen = new Map();
    var cand = new Int32Array(size);           // dùng lại, không cấp phát mỗi nút
    function reach(mask, sp, topCard) {
        if (mask === full) return true;
        if (++nodes > cap) { capped = true; return false; }
        var key = (mask * 32 + sp) * 54 + (topCard + 1);
        var hit = seen.get(key);
        if (hit !== undefined) return hit;

        var ok = false;
        var fm = freeMask(mask), k, nc = 0;
        var tr = CardDefs.rankOf(topCard);
        for (k = 0; k < size; k++) {
            if (!((fm >>> k) & 1)) continue;
            var d = rank[k] - tr; if (d < 0) d = -d;
            if (d !== 1 && d !== 12) continue;
            cand[nc++] = k;
        }
        // Thử nước MỞ NHIỀU Ô trước: tìm ra đường thắng sớm hơn nên tiêu ít nút.
        // Chèn trực tiếp thay vì Array.sort — nc thường 0..3, sort đắt hơn cả
        // phần việc thật và còn tạo closure mỗi nút.
        for (k = 1; k < nc; k++) {
            var v = cand[k], p2 = k - 1;
            while (p2 >= 0 && under[cand[p2]] < under[v]) { cand[p2 + 1] = cand[p2]; p2--; }
            cand[p2 + 1] = v;
        }
        var pick = cand.slice(0, nc);          // giữ lại, vòng đệ quy sẽ ghi đè `cand`
        for (k = 0; k < nc && !ok; k++) {
            ok = reach(mask | (1 << pick[k]), sp, card[pick[k]]);
        }
        if (!ok && sp < ns) ok = reach(mask, sp + 1, stock[sp]);

        seen.set(key, ok);
        return ok;
    }

    var solvable = reach(0, 0, st.waste[0]);
    if (capped) return { ok: false, capped: true, best: 0, nodes: nodes };
    if (!solvable) return { ok: false, capped: false, best: 0, nodes: nodes };
    if (!wantBest) return { ok: true, capped: false, best: 0, nodes: nodes };

    /* ── LƯỢT 2: điểm tối đa — NHÁNH & CẬN ────────────────────────────── */
    /*
     * Vét cạn thuần tuý KHÔNG chạy nổi ở đây. Cây của lượt 1 chỉ có ba chiều
     * (bàn, nọc, lá bãi); lượt này phải thêm chiều `streak` — cùng một bàn,
     * cùng lá bãi, nhưng đang giữ dây 6 thì nước kế đáng 700 còn vừa bấm nọc
     * thì chỉ đáng 100. Nhân thêm 29 giá trị dây là chạm trần nút ở quá nửa số
     * màn, và ngưỡng sao lấy từ một con số chạm trần thì vô nghĩa.
     *
     * Hai thứ cứu nó:
     *
     * 1) CẬN TRÊN (`bound`): nếu từ đây chơi được đường ĐẸP NHẤT TƯỞNG TƯỢNG
     *    ĐƯỢC — dọn thẳng R lá còn lại thành một dây liền, không bấm nọc lần
     *    nào — mà tổng vẫn không vượt kỷ lục đang giữ, thì cả nhánh này bỏ đi
     *    được. Cận này HỢP LỆ vì bấm nọc chỉ có thể làm tệ đi cả ba đằng: mất
     *    50 điểm, cắt dây về 0, và mất 100 điểm nọc thừa.
     *
     * 2) GHI NHỚ THEO ÁP ĐẢO: đã từng tới đúng trạng thái này với điểm tích
     *    luỹ CAO HƠN thì lần này chắc chắn không thể ra kết quả tốt hơn — cắt.
     *    Đây là dạng ghi nhớ dùng được CHUNG với cắt tỉa, khác với ghi nhớ giá
     *    trị thông thường (giá trị bị cắt tỉa làm sai lệch, lưu lại là hỏng).
     *
     * Bỏ qua chuyện game kẹp điểm sàn ở 0. Kẹp chỉ có thể LÀM TĂNG điểm, nên
     * số này là chặn dưới của điểm tối đa thật; ngưỡng sao vì thế hơi dễ hơn
     * chứ không bao giờ thành bất khả. Mọi đường THẮNG đều dương từ xa (28 lá
     * đã là 2800 điểm, nọc đắt nhất chỉ trừ 1150) nên trên thực tế hai con số
     * bằng nhau.
     */
    nodes = 0;
    cap = (budget || 120000) * 4;
    var memo = new Map();
    var STEP = TriPeaksDefs.SC_STEP, PEAK = TriPeaksDefs.SC_PEAK;
    var CLEAR = TriPeaksDefs.SC_CLEAR, LEFT = TriPeaksDefs.SC_LEFTOVER;
    var DRAW = TriPeaksDefs.SC_DRAW;

    /**
     * Điểm THÊM ĐƯỢC tính từ trạng thái này, chính xác tuyệt đối.
     *
     * Trả "điểm thêm được" chứ không phải tổng: nhờ vậy giá trị ghi nhớ độc lập
     * với đường đã đi tới đây, và một trạng thái chỉ phải giải MỘT LẦN.
     *
     * ĐÃ THỬ nhánh-và-cận (cắt theo cận trên) — TỆ HƠN, và đây là ghi lại để
     * đừng ai thử lại: cắt tỉa làm giá trị ghi nhớ mất tính chính xác, nên phải
     * đổi sang ghi nhớ "theo áp đảo" (đã tới đây với điểm cao hơn thì cắt), mà
     * kiểu đó cho phép một trạng thái bị mở lại nhiều lần. Đo trên năm màn đầu:
     * cùng trần nút, điểm tối ưu tìm được TỤT từ 21300 xuống 14400. Vét cạn có
     * ghi nhớ chính xác thắng, chỉ cần cho nó đủ trần.
     */
    function best(mask, sp, topCard, streak) {
        if (mask === full) return CLEAR + (ns - sp) * LEFT;
        if (++nodes > cap) { capped = true; return 0; }
        var key = ((mask * 32 + sp) * 54 + (topCard + 1)) * 32 + streak;
        var hit = memo.get(key);
        if (hit !== undefined) return hit;

        var b = 0, any = false;
        var fm = freeMask(mask), k;
        var tr = CardDefs.rankOf(topCard);
        for (k = 0; k < size; k++) {
            if (!((fm >>> k) & 1)) continue;
            var d = rank[k] - tr; if (d < 0) d = -d;
            if (d !== 1 && d !== 12) continue;
            var after = mask | (1 << k);
            var gain = (streak + 1) * STEP;
            for (var p = 0; p < pm.length; p++) {
                if ((after & pm[p]) === pm[p] && (mask & pm[p]) !== pm[p]) gain += PEAK;
            }
            var v = gain + best(after, sp, card[k], streak + 1);
            if (!any || v > b) { b = v; any = true; }
        }
        if (sp < ns) {
            var w = DRAW + best(mask, sp + 1, stock[sp], 0);
            if (!any || w > b) { b = w; any = true; }
        }
        if (!any) b = 0;
        memo.set(key, b);
        return b;
    }

    var bestScore = best(0, 0, st.waste[0], 0);
    return { ok: true, capped: capped, best: bestScore, nodes: nodes };
};

/* ══════════════════════════════════════════════════════════════════════════
 * ĐO ĐỘ KHÓ — CHỈ CHẠY TRONG tools/tripeaks-gen.js
 * ════════════════════════════════════════════════════════════════════════ */

/** Một ván bot chơi từ đầu tới cuối. Trả `{ won, score }`. */
TriPeaksState.playout = function (cfg, level, seed) {
    var st = new TriPeaksState(cfg);
    var bot = new CardBot(level, seed);
    // Chặn vòng vô hạn: mỗi nước hoặc lấy một lá bàn hoặc tiêu một lá nọc, nên
    // số nước không thể vượt size + stock. Cộng dư ra cho chắc.
    var guard = st.L.size + st.stock.length + 8;
    while (guard-- > 0 && !st.isWon() && !st.isLost()) {
        var mv = st.botMove(bot);
        if (!mv) break;
        if (mv.kind === 'play') st.play(mv.slot); else st.draw();
    }
    if (st.isWon()) st.finish();
    return { won: st.isWon(), score: st.score };
};

/**
 * Tỉ lệ thắng theo cấp, để công cụ sinh màn xếp hạng độ khó (02 §10.3).
 *
 * ── LỆCH CÓ CHỦ Ý SO VỚI TÀI LIỆU ───────────────────────────────────────
 *
 * §10.3 đo cả ba cấp bằng bot. Nhưng cấp HARD ở bản này là bot NHÌN GIỚI HẠN
 * (xem `scoreMoves`), nên nó không thể bảo đảm thắng mọi bàn có lời giải — mà
 * §10.3 lại lấy "HARD thua ⇒ loại màn" làm điều kiện. Ghép hai thứ đó lại thì
 * điều kiện loại màn trở thành "bot tham lam của ta có đủ giỏi không", chứ
 * không còn là tính chất của MÀN.
 *
 * Nên `hard` ở đây lấy từ BỘ DÒ ĐƯỜNG: 100 nếu màn có lời giải, 0 nếu không.
 * Đó đúng là ý định của tài liệu — loại mọi màn không thể thắng — và nó còn
 * mạnh hơn (chứng minh, không phải lấy mẫu) lẫn nhanh hơn nhiều.
 *
 * EASY/NORMAL vẫn lấy mẫu vì epsilon là ngẫu nhiên: cùng một bàn, EASY (eps
 * .25) mỗi lần chơi một kiểu. HARD eps 0 là tất định nên lấy mẫu vô nghĩa.
 */
TriPeaksState.rate = function (cfg, tries, solved) {
    var n = tries || 40, i, w;
    var out = { easy: 0, normal: 0, hard: solved ? 100 : 0 };
    w = 0;
    for (i = 0; i < n; i++) if (TriPeaksState.playout(cfg, 'EASY', cfg.seed + 7919 * (i + 1)).won) w++;
    out.easy = Math.round(w * 100 / n);
    w = 0;
    for (i = 0; i < n; i++) if (TriPeaksState.playout(cfg, 'NORMAL', cfg.seed + 104729 * (i + 1)).won) w++;
    out.normal = Math.round(w * 100 / n);
    return out;
};

/**
 * Hạng độ khó suy ra từ tỉ lệ thắng. '' nghĩa là bàn KHÔNG có lời giải — loại.
 *
 * ── LỆCH CÓ CHỦ Ý SO VỚI DẢI CỦA 02 §10.3 ───────────────────────────────
 *
 * Tài liệu chốt: DỄ là (EASY > 55, NORMAL > 85). Đo thật thì KHÔNG CÓ cấu
 * hình nào của TriPeaks đạt được — bàn dễ nhất dựng được (LOW4, nọc kịch trần
 * 27 lá) mới cho EASY 41% / NORMAL 75%. Đó không phải lỗi cân bằng mà là trần
 * cứng của luật chơi: `CardBot.EPS.EASY = 0.25` nghĩa là cứ bốn nước lại có
 * một nước bốc bừa trong TOP-3, mà TriPeaks là game một nước sai đứt cả dây.
 * Con số đó nằm trong CardKit dùng chung, không sửa được cho riêng game này.
 *
 * Nên ba dải ở đây được HIỆU CHUẨN LẠI theo đúng bot này, giữ nguyên ý định
 * của tài liệu (ba hạng phân biệt rõ, xếp theo tỉ lệ thắng) chứ không giữ
 * nguyên con số:
 *
 *      hạng   NORMAL     ~ tương ứng cấu hình
 *      DE     ≥ 55       LOW4/FALLS nọc gần trần
 *      VUA    20 … 54    CLASSIC nọc trần, FALLS bị siết
 *      KHO    < 20       TALL2/DIAMOND, CLASSIC siết mạnh, có ổ khoá
 *
 * Chỉ xếp theo NORMAL. EASY quá nhiễu để làm trục thứ hai: 16 ván mẫu ở mức
 * 40% có sai số chuẩn ±12 điểm, ghép hai trục nhiễu là xếp hạng theo may rủi.
 *
 * `r.hard` KHÔNG phải tỉ lệ thắng của bot HARD mà là kết luận của BỘ DÒ ĐƯỜNG
 * (100 = có lời giải). Lý do ở `TriPeaksState.rate`.
 */
TriPeaksState.classify = function (r) {
    if (r.hard < 100) return '';                                  // không thắng nổi
    if (r.normal >= 55) return 'DE';
    if (r.normal >= 20) return 'VUA';
    return 'KHO';
};

/**
 * Chọn `n` ô để khoá.
 *
 * Ba ràng buộc, mỗi cái đều từng làm hỏng một bản thử:
 *  1. KHÔNG kề nhau — hai ổ khoá cạnh nhau chờ nhau là chết vĩnh viễn.
 *  2. Phải có lá che VÀ có lá kề — ô đỉnh ngọn không có gì kề thì khoá vô
 *     nghĩa (mở ngay khi ngửa), người chơi thấy ổ khoá mà chẳng phải làm gì.
 *  3. Không ở hàng đáy — hàng đáy là nơi bắt đầu mọi thứ; khoá ở đó là bàn mở
 *     ra đã bí.
 */
TriPeaksState.pickLocks = function (layoutIdx, n, rng) {
    var L = TriPeaksDefs.layout(layoutIdx);
    TriPeaksState.prepare(L);
    var pool = [];
    for (var i = 0; i < L.size; i++) {
        if (L.ROW[i] === L.tiers - 1) continue;
        if (!L.COVERS[i].length || !L.SIDES[i].length) continue;
        pool.push(i);
    }
    rng.shuffle(pool);
    var out = [];
    for (i = 0; i < pool.length && out.length < n; i++) {
        var s = pool[i], bad = false;
        for (var j = 0; j < out.length; j++) {
            if (L.SIDES[s].indexOf(out[j]) >= 0) { bad = true; break; }
        }
        if (!bad) out.push(s);
    }
    out.sort(function (a, b) { return a - b; });
    return out;
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TriPeaksState: TriPeaksState };
}
