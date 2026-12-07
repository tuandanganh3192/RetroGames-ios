/**
 * Pusoy - PusoyState.js - LUẬT THUẦN. Xem 09-PUSOY.md §1 và §2.
 *
 * KHÔNG chạm `cc`. `tools/pusoy-sim.js` nạp thẳng file này, nên bàn chơi và bộ
 * mô phỏng chấm điểm bằng ĐÚNG MỘT đoạn code. Viết luật hai lần là hai lần lệch
 * nhau - bài học đã trả giá ở King Match (#420, #424).
 *
 * -- BA CÁI BẪY CỦA HÀM `compare`, GHI RA ĐỂ KHỎI PHẢI TÌM LẠI ---------------
 *
 * 1. HAI BÊN CÙNG XẾP LỖI = 0, không phải "cả hai bị quét". Bỏ nhánh này là
 *    điểm bàn không còn tổng bằng 0.
 *
 * 2. HOÀ CHI THÌ KHÔNG AI ĐƯỢC GÌ. Không có `else` ngầm nào cộng điểm cho người
 *    đứng sau. Và KHÔNG so chất để phá thế hoà (§1.4).
 *
 * 3. BỊ QUÉT CŨNG PHẢI TRỪ `scoopBonus` - nhánh `losses === 3`. Đây là lỗi nguy
 *    hiểm nhất của cả tài liệu, vì `compare(a,b)` chỉ chạy MỘT lần cho mỗi cặp
 *    (net[a] += p; net[b] -= p) nên thiếu nhánh này thì bất biến tổng-bằng-0
 *    VẪN ĐÚNG. Sim không bắt được. Chỉ có đọc code mới bắt được.
 *
 * -- VÌ SAO `setting[seat]` LÀ null CHO TỚI KHI GHẾ ĐÓ XẾP XONG --------------
 *
 * Không khởi tạo sẵn một cách xếp mặc định. Nếu khởi tạo sẵn thì một lỗi luồng
 * nào đó sẽ làm ghế chưa xếp vẫn được tính điểm, và nó sẽ IM LẶNG - bàn ra kết
 * quả trông hợp lý, chỉ là sai.
 */

var PusoyState = function (rules, seed) {
    this.rules   = rules;
    this.rng     = new CardRng(seed);
    this.seed    = seed;                          // giữ để "chơi lại đúng ván này"
    this.hands   = [[], [], [], []];
    this.setting = [null, null, null, null];      // { front:[3], middle:[5], back:[5] }
    this.fouled  = [false, false, false, false];
    this.locked  = [false, false, false, false];
    this.result  = null;
    this.handNo  = 0;
};

/* == chia bài =========================================================== */

/**
 * Chia 13 lá cho mỗi ghế. KHÔNG có nọc - 52 lá chia hết cho 4.
 *
 * Bàn 2 hoặc 3 người (rules.players) vẫn chia 13 lá mỗi ghế, phần còn lại của bộ
 * bài bỏ ra ngoài. Đó là cách bàn Pusoy thật làm.
 */
PusoyState.prototype.deal = function () {
    var deck = this.rng.deck(), i, s;
    var n = this.rules.players;
    this.hands = [[], [], [], []];
    this.setting = [null, null, null, null];
    this.fouled = [false, false, false, false];
    this.locked = [false, false, false, false];
    this.result = null;
    for (s = 0; s < n; s++) {
        for (i = 0; i < 13; i++) this.hands[s].push(deck[s * 13 + i]);
        PusoyState.sortHand(this.hands[s]);
    }
    return this;
};

/** Sắp tay bài theo quân poker giảm dần rồi theo chất. Xếp TẠI CHỖ. */
PusoyState.sortHand = function (h) {
    h.sort(function (a, b) {
        var d = PokerEval.pv(b) - PokerEval.pv(a);
        return d || (((a / 13) | 0) - ((b / 13) | 0));
    });
    return h;
};

/** Ghế `seat` nộp cách xếp. Đây là chỗ DUY NHẤT đặt `fouled`. */
PusoyState.prototype.submit = function (seat, setting) {
    this.setting[seat] = setting;
    this.fouled[seat] = PusoyState.isFoul(setting, this.rules);
    this.locked[seat] = true;
    return this;
};

PusoyState.prototype.allLocked = function () {
    for (var i = 0; i < this.rules.players; i++) if (!this.locked[i]) return false;
    return true;
};

/* == hai hàm luật quan trọng nhất (§2.1) ================================ */

/** Ba điểm của một cách xếp. Chi trên và chi 5 lá dùng CHUNG thang điểm. */
PusoyState.rankSet = function (setting, rules) {
    return {
        f: PokerEval.score3(setting.front, rules.frontAllowsStraight),
        m: PokerEval.score5(setting.middle),
        b: PokerEval.score5(setting.back)
    };
};

/** true = XẾP LỖI. Ràng buộc sống chết của game: back >= middle >= front (§1.3). */
PusoyState.isFoul = function (setting, rules) {
    if (!setting || !setting.front || setting.front.length !== 3 ||
        setting.middle.length !== 5 || setting.back.length !== 5) return true;
    var r = PusoyState.rankSet(setting, rules);
    return !(r.b >= r.m && r.m >= r.f);
};

/**
 * Cặp chi nào phá thứ tự. Trả -1 nếu không có.
 *   0 = chi giữa mạnh hơn chi dưới
 *   1 = chi trên mạnh hơn chi giữa
 * Màn ARRANGE dùng cái này để nói SAI Ở ĐÂU, không chỉ nói "sai" (§6.2 mục 2).
 */
PusoyState.foulWhere = function (setting, rules) {
    var r = PusoyState.rankSet(setting, rules);
    if (r.m > r.b) return 0;
    if (r.f > r.m) return 1;
    return -1;
};

/** Tổng thưởng royalty của một cách xếp. 0 khi `royaltyOn` tắt hoặc xếp lỗi. */
PusoyState.royalty = function (setting, rules) {
    if (!rules.royaltyOn) return 0;
    var r = PusoyState.rankSet(setting, rules);
    var T = PusoyDefs.ROYALTY;
    return T.front[PokerEval.cat(r.f)] +
           T.middle[PokerEval.cat(r.m)] +
           T.back[PokerEval.cat(r.b)];
};

/**
 * So hai cách xếp. Trả object đủ cho màn ngửa bài, `pts` là điểm A ăn của B.
 *
 * Nhận thẳng `setting` + cờ `fouled` chứ không nhận chỉ số ghế: hàm mục tiêu của
 * bot và bộ mô phỏng phải so được hai cách xếp bất kỳ, kể cả khi chưa có bàn nào.
 */
PusoyState.compareRows = function (A, aFoul, B, bFoul, rules) {
    var sb = rules.scoopBonus;

    // Bẫy 1: hai bên cùng lỗi thì BỎ QUA, không phải cả hai bị quét.
    if (aFoul && bFoul) {
        return { pts: 0, rows: [0, 0, 0], scoopA: false, scoopB: false, bothFoul: true };
    }
    if (aFoul) {
        return { pts: -(3 + sb), rows: [-1, -1, -1], scoopA: false, scoopB: true, foulA: true };
    }
    if (bFoul) {
        return { pts: (3 + sb), rows: [1, 1, 1], scoopA: true, scoopB: false, foulB: true };
    }

    var ra = PusoyState.rankSet(A, rules), rb = PusoyState.rankSet(B, rules);
    var pair = [[ra.f, rb.f], [ra.m, rb.m], [ra.b, rb.b]];
    var rows = [0, 0, 0], pts = 0, wins = 0, losses = 0, i;

    for (i = 0; i < 3; i++) {
        if (pair[i][0] > pair[i][1]) { rows[i] = 1; pts += 1; wins++; }
        else if (pair[i][0] < pair[i][1]) { rows[i] = -1; pts -= 1; losses++; }
        // Bẫy 2: bằng nhau = HOÀ. Không cộng, không trừ, KHÔNG so chất.
    }

    if (wins === 3) pts += sb;
    if (losses === 3) pts -= sb;   // Bẫy 3. Thiếu dòng này sim KHÔNG bắt được.

    if (rules.royaltyOn) {
        pts += PusoyState.royalty(A, rules) - PusoyState.royalty(B, rules);
    }

    return { pts: pts, rows: rows, scoopA: wins === 3, scoopB: losses === 3 };
};

/** Chỉ lấy điểm. Dùng ở chỗ không cần chi tiết từng chi. */
PusoyState.compare = function (A, aFoul, B, bFoul, rules) {
    return PusoyState.compareRows(A, aFoul, B, bFoul, rules).pts;
};

/* == chấm điểm cả bàn (§2.2 + §2.3) ===================================== */

/**
 * Chấm cả bàn. 4 người = 6 cặp so x 3 chi = 18 phép so.
 *
 * `result` giữ luôn bảng 3 x players để màn ngửa bài hiện được dấu +2/-1 của
 * RIÊNG từng hàng mà không phải tính lại lúc vẽ (§2.3).
 */
PusoyState.prototype.scoreHand = function () {
    var n = this.rules.players, i, j, c;
    var net = [0, 0, 0, 0];
    var detail = [];
    var chi = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];   // chi[hàng][ghế]
    var scoop = [0, 0, 0, 0];      // quét được bao nhiêu đối thủ
    var scooped = [0, 0, 0, 0];    // bị bao nhiêu đối thủ quét

    for (i = 0; i < n; i++) {
        for (j = i + 1; j < n; j++) {
            var r = PusoyState.compareRows(this.setting[i], this.fouled[i],
                                           this.setting[j], this.fouled[j], this.rules);
            net[i] += r.pts;
            net[j] -= r.pts;
            for (c = 0; c < 3; c++) { chi[c][i] += r.rows[c]; chi[c][j] -= r.rows[c]; }
            if (r.scoopA) { scoop[i]++; scooped[j]++; }
            if (r.scoopB) { scoop[j]++; scooped[i]++; }
            detail.push({ a: i, b: j, pts: r.pts, rows: r.rows.slice() });
        }
    }

    this.result = {
        net: net, detail: detail, chi: chi,
        scoop: scoop, scooped: scooped,
        fouled: this.fouled.slice()
    };
    return this.result;
};

/**
 * In bốn cách xếp ra dạng text. §9: `cc.log` SỐNG trên bản release, và đây là
 * cách duy nhất dựng lại một ván lỗi từ logcat trên máy không root.
 *
 * Trả về chuỗi chứ không tự gọi `cc.log` - file này không được chạm `cc`. Bên
 * gọi (PusoyRevealUI / PusoyController) tự in.
 */
PusoyState.prototype.dumpText = function () {
    var out = ['PUSOY seed=' + this.seed + ' hand=' + this.handNo], i, k;
    var CH = ['F', 'M', 'B'], KEY = ['front', 'middle', 'back'];
    for (i = 0; i < this.rules.players; i++) {
        var s = this.setting[i];
        if (!s) { out.push('  seat' + i + ' <chua xep>'); continue; }
        var line = '  seat' + i + (this.fouled[i] ? ' FOUL' : '     ');
        for (k = 0; k < 3; k++) {
            var cs = s[KEY[k]].map(function (c) { return CardDefs.code(c); }).join(' ');
            var sc = (k === 0) ? PokerEval.score3(s.front, this.rules.frontAllowsStraight)
                               : PokerEval.score5(s[KEY[k]]);
            line += ' | ' + CH[k] + ':' + cs + ' [' + PokerEval.name(sc) + ']';
        }
        out.push(line);
    }
    if (this.result) out.push('  net=' + this.result.net.join(','));
    return out.join('\n');
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyState: PusoyState };
}
