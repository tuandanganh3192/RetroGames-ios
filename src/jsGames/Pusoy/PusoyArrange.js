/**
 * Pusoy - PusoyArrange.js - LIỆT KÊ CÁCH XẾP. Xem 09-PUSOY.md §4.3 và §5.
 *
 * KHÔNG chạm `cc`. `tools/pusoy-sim.js` nạp thẳng file này.
 *
 * -- VÌ SAO BÀI TOÁN NÀY DỄ --------------------------------------------------
 *
 * Một tay 13 lá có C(13,3) x C(10,5) = 286 x 252 = 72.072 cách xếp. Đó là số
 * NHỎ: quét hết được, nên `HARD` chơi tối ưu THẬT theo hàm mục tiêu chứ không
 * xấp xỉ. Cả tám game bài chỉ Pusoy có tính chất này.
 *
 * Nhưng chấm 72.072 lần thì chậm, mà thực ra chỉ có
 *   C(13,5) + C(13,3) = 1287 + 286 = 1573
 * tay bài KHÁC NHAU. Nên chấm sẵn 1.573 tay vào hai mảng tra theo BITMASK 13 bit
 * rồi vòng lặp chính chỉ còn đọc mảng.
 *
 * -- CẮT ĐÔI SỐ VÒNG: 72.072 -> 36.036 --------------------------------------
 *
 * Với một chi trên đã chọn, 10 lá còn lại chia đôi thành hai bộ 5. Duyệt hết 252
 * cách chọn chi giữa là duyệt MỖI cặp HAI LẦN (một lần bộ X làm chi giữa, một
 * lần bộ X làm chi dưới). Mà ràng buộc `back >= middle` chỉ cho một trong hai
 * chiều sống sót. Nên chỉ duyệt 126 cặp và tự gán bộ MẠNH HƠN làm chi dưới -
 * cùng kết quả, một nửa công.
 *
 * Ba bảng `_M3` / `_M5` (điểm) và `_PAIRA` / `_PAIRB` (mặt nạ của 36.036 cặp)
 * cấp phát MỘT LẦN ở cấp module. `_PAIRA/_PAIRB` chỉ phụ thuộc CHỈ SỐ lá chứ
 * không phụ thuộc lá bài nào, nên dựng một lần rồi dùng mãi.
 *
 * -- CẮT LÁT: KHÔNG ĐƯỢC CHẠY 36.036 VÒNG TRONG MỘT KHUNG -------------------
 *
 * Nút AUTO của màn ARRANGE chạy đúng thuật toán này (45ms trên BlueStacks A11).
 * 45ms trong một khung là một cú giật tay nhìn thấy được, và người chơi đọc cái
 * giật đó thành treo game (bảng bẫy §9). Nên API ở đây là `begin`/`step`:
 * `step(job, 12)` chạy tối đa 12ms rồi trả về, bên gọi lặp qua `scheduleUpdate`.
 * `best()` chỉ là `begin` + `step` không giới hạn, dùng cho bot và cho sim.
 */

var PusoyArrange = {

    NMASK: 8192,        // 1 << 13
    FULL: 0x1FFF,
    NFRONT: 286,        // C(13,3)
    NPAIR: 126,         // C(10,5) / 2
    NFIVE: 1287,        // C(13,5)

    _ready: false
};

/** Int32Array nếu có, mảng thường nếu không. JSB có, node có. */
PusoyArrange._ints = function (n) {
    if (typeof Int32Array !== 'undefined') return new Int32Array(n);
    var a = new Array(n);
    for (var i = 0; i < n; i++) a[i] = 0;
    return a;
};

PusoyArrange._floats = function (n) {
    if (typeof Float64Array !== 'undefined') return new Float64Array(n);
    var a = new Array(n);
    for (var i = 0; i < n; i++) a[i] = 0;
    return a;
};

/**
 * Dựng mọi bảng tra. Gọi được nhiều lần, chỉ chạy thật một lần.
 *
 * Tốn ~290 KB bộ nhớ (hai mảng 36.036 số nguyên + vài mảng nhỏ), dựng mất vài
 * ms. Đổi lại mỗi lần xếp bài rẻ đi khoảng 25 lần.
 */
PusoyArrange._init = function () {
    if (this._ready) return;
    var i, j, k, l, m, n, idx;

    // 286 chi trên: bộ 3 chỉ số + mặt nạ.
    var c3 = [], m3 = this._ints(this.NFRONT);
    idx = 0;
    for (i = 0; i < 13; i++) for (j = i + 1; j < 13; j++) for (k = j + 1; k < 13; k++) {
        c3.push([i, j, k]);
        m3[idx++] = (1 << i) | (1 << j) | (1 << k);
    }

    // 1287 tay 5 lá: bộ 5 chỉ số + mặt nạ.
    var c5 = [], m5 = this._ints(this.NFIVE);
    idx = 0;
    for (i = 0; i < 13; i++) for (j = i + 1; j < 13; j++) for (k = j + 1; k < 13; k++)
    for (l = k + 1; l < 13; l++) for (m = l + 1; m < 13; m++) {
        c5.push([i, j, k, l, m]);
        m5[idx++] = (1 << i) | (1 << j) | (1 << k) | (1 << l) | (1 << m);
    }

    // 126 cách chọn 5 trong 10 vị trí CÓ CHỨA vị trí 0. Mỗi cái đại diện cho
    // một cặp {bộ, phần bù} - đây là chỗ cắt đôi 252 xuống 126.
    var half = [];
    for (i = 0; i < 10; i++) for (j = i + 1; j < 10; j++) for (k = j + 1; k < 10; k++)
    for (l = k + 1; l < 10; l++) for (m = l + 1; m < 10; m++) {
        if (i !== 0) continue;
        half.push([i, j, k, l, m]);
    }

    // 286 x 126 mặt nạ cặp. Chỉ phụ thuộc CHỈ SỐ nên dựng một lần.
    var pa = this._ints(this.NFRONT * this.NPAIR);
    var pb = this._ints(this.NFRONT * this.NPAIR);
    for (n = 0; n < this.NFRONT; n++) {
        var fm = m3[n];
        var rest = [];
        for (i = 0; i < 13; i++) if (!(fm & (1 << i))) rest.push(i);
        var restMask = this.FULL ^ fm;
        var base = n * this.NPAIR;
        for (j = 0; j < this.NPAIR; j++) {
            var h = half[j];
            var ma = (1 << rest[h[0]]) | (1 << rest[h[1]]) | (1 << rest[h[2]]) |
                     (1 << rest[h[3]]) | (1 << rest[h[4]]);
            pa[base + j] = ma;
            pb[base + j] = restMask ^ ma;
        }
    }

    this._c3 = c3; this._m3 = m3;
    this._c5 = c5; this._m5 = m5;
    this._PAIRA = pa; this._PAIRB = pb;

    this._M3 = this._ints(this.NMASK);
    this._M5 = this._ints(this.NMASK);
    this._PF = this._floats(this.NMASK);
    this._PM = this._floats(this.NMASK);
    this._PB = this._floats(this.NMASK);
    this._RF = this._ints(this.NMASK);
    this._RM = this._ints(this.NMASK);
    this._RB = this._ints(this.NMASK);

    this._ready = true;
};

/**
 * Tra bảng phân vị: xác suất chi có điểm `score` thắng một chi cùng loại.
 *
 * `marks` là 64 mốc điểm tăng dần (§5.4). Trả về (số mốc <= score) / 64, tức
 * một số trong [0, 1]. Tìm nhị phân - hàm này chạy 1.573 lần mỗi lần xếp bài.
 */
PusoyArrange.pct = function (marks, score) {
    var lo = 0, hi = marks.length;
    while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (marks[mid] <= score) lo = mid + 1; else hi = mid;
    }
    return lo / marks.length;
};

/**
 * Bắt đầu một lượt quét. Trả về `job` để `step` chạy tiếp.
 *
 * @param hand 13 lá (mảng số 0..51)
 * @param rules bảng công tắc §1.7
 * @param opt {
 *   ev:         false = tổng sức mạnh (NORMAL) · true = kỳ vọng đơn vị (HARD)
 *   scoopBonus: hệ số quét đã nhân cá tính (§5.6)
 *   pct:        PusoyDefs.PCT, bắt buộc khi ev = true
 * }
 */
PusoyArrange.begin = function (hand, rules, opt) {
    this._init();
    opt = opt || {};

    var M3 = this._M3, M5 = this._M5, i, t, mk;
    var c3 = this._c3, m3 = this._m3, c5 = this._c5, m5 = this._m5;
    var fas = !!rules.frontAllowsStraight;
    var buf3 = [0, 0, 0], buf5 = [0, 0, 0, 0, 0];

    for (i = 0; i < this.NFRONT; i++) {
        t = c3[i];
        buf3[0] = hand[t[0]]; buf3[1] = hand[t[1]]; buf3[2] = hand[t[2]];
        M3[m3[i]] = PokerEval.score3(buf3, fas);
    }
    for (i = 0; i < this.NFIVE; i++) {
        t = c5[i];
        buf5[0] = hand[t[0]]; buf5[1] = hand[t[1]]; buf5[2] = hand[t[2]];
        buf5[3] = hand[t[3]]; buf5[4] = hand[t[4]];
        M5[m5[i]] = PokerEval.score5(buf5);
    }

    var ev = !!opt.ev;
    var roy = ev && !!rules.royaltyOn;

    if (ev) {
        // Phân vị và thưởng cũng chỉ phụ thuộc ĐIỂM, nên tra sẵn 1.573 ô luôn
        // thay vì tra 36.036 lần trong vòng lặp chính.
        var P = opt.pct || PusoyDefs.PCT;
        var PF = this._PF, PM = this._PM, PB = this._PB;
        var RF = this._RF, RM = this._RM, RB = this._RB;
        var T = PusoyDefs.ROYALTY;
        for (i = 0; i < this.NFRONT; i++) {
            mk = m3[i];
            PF[mk] = PusoyArrange.pct(P.front, M3[mk]);
            if (roy) RF[mk] = T.front[PokerEval.cat(M3[mk])];
        }
        for (i = 0; i < this.NFIVE; i++) {
            mk = m5[i];
            PM[mk] = PusoyArrange.pct(P.middle, M5[mk]);
            PB[mk] = PusoyArrange.pct(P.back, M5[mk]);
            if (roy) {
                RM[mk] = T.middle[PokerEval.cat(M5[mk])];
                RB[mk] = T.back[PokerEval.cat(M5[mk])];
            }
        }
    }

    // Giữ BA cách xếp tốt nhất chứ không phải một. `epsilon` của 08-BOT-CHUNG §2
    // chỉ được bốc trong TOP-K, và danh sách nước CẤM (ở đây là cách xếp lỗi)
    // phải lọc TRƯỚC - vòng lặp dưới không bao giờ để một cách xếp lỗi lọt vào
    // ba ô này, nên epsilon không thể làm bot nộp bài lỗi (§5.1).
    return {
        hand: hand, rules: rules,
        ev: ev, roy: roy,
        sbn: (opt.scoopBonus === undefined) ? rules.scoopBonus : opt.scoopBonus,
        a: 0,
        tv: [-Infinity, -Infinity, -Infinity],
        tf: [0, 0, 0], tm: [0, 0, 0], tb: [0, 0, 0],
        done: false
    };
};

/**
 * Chạy tiếp tối đa `msBudget` mili giây. Trả true khi đã quét hết.
 *
 * `msBudget <= 0` nghĩa là chạy một mạch (bot và sim dùng đường này; chỉ nút
 * AUTO mới cắt lát). Đồng hồ chỉ đọc mỗi 8 chi trên - `Date.now()` gọi 286 lần
 * thì rẻ, gọi 36.036 lần thì chính nó thành phần tốn nhất.
 */
PusoyArrange.step = function (job, msBudget) {
    if (job.done) return true;

    var M3 = this._M3, M5 = this._M5;
    var PA = this._PAIRA, PB2 = this._PAIRB, m3 = this._m3;
    var PF = this._PF, PM = this._PM, PBk = this._PB;
    var RF = this._RF, RM = this._RM, RB = this._RB;
    var NP = this.NPAIR, NF = this.NFRONT;
    var ev = job.ev, roy = job.roy, sbn = job.sbn;

    var tv = job.tv, tf = job.tf, tm = job.tm, tb = job.tb;
    var v0 = tv[0], v1 = tv[1], v2 = tv[2];
    var limited = msBudget > 0;
    var t0 = limited ? Date.now() : 0;

    var a = job.a;
    for (; a < NF; a++) {
        if (limited && (a & 7) === 0 && a > job.a && (Date.now() - t0) >= msBudget) break;

        var fm = m3[a], fs = M3[fm];
        var base = a * NP;
        for (var j = 0; j < NP; j++) {
            var ka = PA[base + j], kb = PB2[base + j];
            var sa = M5[ka], sb = M5[kb];
            var mm, bm, ms, bs;
            // Bộ mạnh hơn làm chi dưới. Ràng buộc back >= middle tự thoả.
            if (sa >= sb) { bm = ka; bs = sa; mm = kb; ms = sb; }
            else          { bm = kb; bs = sb; mm = ka; ms = sa; }
            if (ms < fs) continue;              // chi trên mạnh hơn chi giữa = lỗi

            var val;
            if (ev) {
                var pf = PF[fm], pm = PM[mm], pb = PBk[bm];
                val = pf + pm + pb
                    + sbn * (pf * pm * pb)
                    - sbn * ((1 - pf) * (1 - pm) * (1 - pb));
                if (roy) val += RF[fm] + RM[mm] + RB[bm];
            } else {
                val = fs + ms + bs;
            }
            // Chèn vào bảng ba ô. So với ô CUỐI trước - đại đa số vòng lặp dừng
            // ngay ở đây nên đây là phép so duy nhất chạy 36.036 lần.
            if (val > v2) {
                if (val > v0) {
                    v2 = v1; tf[2] = tf[1]; tm[2] = tm[1]; tb[2] = tb[1];
                    v1 = v0; tf[1] = tf[0]; tm[1] = tm[0]; tb[1] = tb[0];
                    v0 = val; tf[0] = fm; tm[0] = mm; tb[0] = bm;
                } else if (val > v1) {
                    v2 = v1; tf[2] = tf[1]; tm[2] = tm[1]; tb[2] = tb[1];
                    v1 = val; tf[1] = fm; tm[1] = mm; tb[1] = bm;
                } else {
                    v2 = val; tf[2] = fm; tm[2] = mm; tb[2] = bm;
                }
            }
        }
    }

    job.a = a;
    tv[0] = v0; tv[1] = v1; tv[2] = v2;
    if (a >= NF) job.done = true;
    return job.done;
};

/**
 * Đổi mặt nạ hạng `rank` (0 = tốt nhất) thành cách xếp thật.
 * null nếu chưa tìm được gì ở hạng đó.
 */
PusoyArrange.result = function (job, rank) {
    rank = rank || 0;
    if (job.tv[rank] === -Infinity) return null;
    var hand = job.hand, i;
    var f = [], m = [], b = [];
    var kf = job.tf[rank], km = job.tm[rank], kb = job.tb[rank];
    for (i = 0; i < 13; i++) {
        var bit = 1 << i;
        if (kf & bit) f.push(hand[i]);
        else if (km & bit) m.push(hand[i]);
        else if (kb & bit) b.push(hand[i]);
    }
    return { front: f, middle: m, back: b, value: job.tv[rank] };
};

/** Cả ba cách xếp tốt nhất, để `CardBot.pick` bốc epsilon trong TOP-K. */
PusoyArrange.results = function (job) {
    var out = [];
    for (var r = 0; r < 3; r++) {
        var s = PusoyArrange.result(job, r);
        if (s) out.push({ move: s, score: s.value });
    }
    return out;
};

/** Quét một mạch. Dùng cho bot và cho sim; nút AUTO dùng begin/step. */
PusoyArrange.best = function (hand, rules, opt) {
    var job = this.begin(hand, rules, opt);
    this.step(job, 0);
    return this.result(job, 0);
};

/**
 * Các cách xếp "hàng xóm" của `setting`: đổi MỘT lá giữa hai chi, và chỉ giữ
 * lại cái nào vẫn ĐÚNG THỨ TỰ. Dùng cho epsilon của EASY (§5.2) - epsilon phải
 * bốc trong danh sách đã lọc nước cấm, và ở Pusoy nước cấm chính là xếp lỗi.
 */
PusoyArrange.neighbours = function (setting, rules, max) {
    var out = [];
    var pairs = [['front', 'middle'], ['middle', 'back'], ['front', 'back']];
    for (var p = 0; p < pairs.length; p++) {
        var ka = pairs[p][0], kb = pairs[p][1];
        for (var i = 0; i < setting[ka].length; i++) {
            for (var j = 0; j < setting[kb].length; j++) {
                var s = {
                    front: setting.front.slice(),
                    middle: setting.middle.slice(),
                    back: setting.back.slice()
                };
                var t = s[ka][i]; s[ka][i] = s[kb][j]; s[kb][j] = t;
                if (PusoyState.isFoul(s, rules)) continue;
                var r = PusoyState.rankSet(s, rules);
                s.value = r.f + r.m + r.b;
                out.push(s);
                if (max && out.length >= max * 4) { p = pairs.length; break; }
            }
            if (p >= pairs.length) break;
        }
    }
    out.sort(function (a, b) { return b.value - a.value; });
    return max ? out.slice(0, max) : out;
};

/* == EASY: xếp theo luật tay, và nó sai một cách rất người (§5.3) ======== */

/**
 * Thuật toán của người mới học: dồn hết vào chi dưới, bỏ mặc chi trên.
 *
 * Trả { setting, fallback:false } nếu sửa được thứ tự, hoặc { fallback:true }
 * nếu không - lúc đó bên gọi phải rơi về NORMAL cho ván đó. KHÔNG BAO GIỜ trả
 * về một cách xếp lỗi (§5.1): xếp lỗi là tự sát chứ không phải chơi dở, và một
 * bot tự sát thì người chơi kết luận game tính điểm sai.
 *
 * `tools/pusoy-sim.js` phải đếm tỉ lệ `fallback` - trên 2% nghĩa là vòng sửa
 * lỗi thứ tự bên dưới viết sai (§5.3 bước 4).
 */
PusoyArrange.easy = function (hand, rules) {
    this._init();
    var i, j, k, l, m, t;
    var fas = !!rules.frontAllowsStraight;
    var buf = [0, 0, 0, 0, 0];

    // 1. Tay 5 lá MẠNH NHẤT trong 13 lá -> chi dưới.
    var c5 = this._c5;
    var bestS = -1, bestIdx = null;
    for (i = 0; i < this.NFIVE; i++) {
        t = c5[i];
        buf[0] = hand[t[0]]; buf[1] = hand[t[1]]; buf[2] = hand[t[2]];
        buf[3] = hand[t[3]]; buf[4] = hand[t[4]];
        var s = PokerEval.score5(buf);
        if (s > bestS) { bestS = s; bestIdx = t; }
    }
    var used = 0;
    var back = [];
    for (i = 0; i < 5; i++) { back.push(hand[bestIdx[i]]); used |= (1 << bestIdx[i]); }

    // 2. Tay 5 lá mạnh nhất trong 8 lá còn lại -> chi giữa.
    var rest = [];
    for (i = 0; i < 13; i++) if (!(used & (1 << i))) rest.push(hand[i]);
    bestS = -1;
    var pick = null;
    for (i = 0; i < 8; i++) for (j = i + 1; j < 8; j++) for (k = j + 1; k < 8; k++)
    for (l = k + 1; l < 8; l++) for (m = l + 1; m < 8; m++) {
        buf[0] = rest[i]; buf[1] = rest[j]; buf[2] = rest[k];
        buf[3] = rest[l]; buf[4] = rest[m];
        var s2 = PokerEval.score5(buf);
        if (s2 > bestS) { bestS = s2; pick = [i, j, k, l, m]; }
    }
    var mid = [], front = [], taken = 0;
    for (i = 0; i < 5; i++) { mid.push(rest[pick[i]]); taken |= (1 << pick[i]); }
    for (i = 0; i < 8; i++) if (!(taken & (1 << i))) front.push(rest[i]);

    // 3+4. Sửa thứ tự. Đổi chi giữa <-> chi dưới trước; còn lỗi thì đổi lá cao
    //      nhất của chi trên lấy lá thấp nhất của chi giữa, tối đa 6 lượt.
    var set = { front: front, middle: mid, back: back };
    for (var pass = 0; pass <= PusoyDefs.EASY_REPAIR_MAX; pass++) {
        var r = PusoyState.rankSet(set, rules);
        if (r.b >= r.m && r.m >= r.f) return { setting: set, fallback: false };

        if (r.m > r.b) {
            var tmp = set.middle; set.middle = set.back; set.back = tmp;
            continue;
        }
        // r.f > r.m
        var hiF = 0, loM = 0;
        for (i = 1; i < 3; i++) if (PokerEval.PV[set.front[i]] > PokerEval.PV[set.front[hiF]]) hiF = i;
        for (i = 1; i < 5; i++) if (PokerEval.PV[set.middle[i]] < PokerEval.PV[set.middle[loM]]) loM = i;
        var sw = set.front[hiF]; set.front[hiF] = set.middle[loM]; set.middle[loM] = sw;
    }

    return { fallback: true };
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyArrange: PusoyArrange };
}
