// FILE: src/jsGames/PixelFist/PFInput.js
/**
 * PFInput — bộ đệm tay cầm của một võ sĩ: mỗi khung ghi hướng TUYỆT ĐỐI (numpad 1-9, 5 = thả, 6 = phải) + nút đang giữ
 * + nút vừa bấm. Đọc theo hướng TƯƠNG ĐỐI lúc kiểm (6 = phía mặt võ sĩ đang nhìn) — vượt qua đầu đối thủ giữa lệnh vẫn
 * đúng chiều mới.
 *
 * Lệnh tay quét NGƯỢC từ khung mới nhất: bước cuối phải nằm trong LAST khung gần nhất, mỗi bước trước đó trong STEP khung
 * kể từ bước sau nó (cách làm của các game đối kháng kinh điển, cửa sổ ~12 khung). Giữ hướng (charge) = đếm khung liên tiếp.
 * Nút bấm có hạn đệm BTN_BUF khung và bị "tiêu" khi đã ra đòn (một lần bấm không ra hai đòn).
 * Không cấp phát gì trong khung chạy: mọi mảng dựng một lần.
 */
var PFInput = function () {
    this.dir = new Uint8Array(PFInput.N);
    this.btn = new Uint8Array(PFInput.N);
    this.edge = new Uint8Array(PFInput.N);
    this.t = 0;                         // số khung đã ghi
    this.held = 0;
    this.abs = 5;
    this.usedP = -1; this.usedK = -1; this.usedS = -1; this.usedX = -1;
};
PFInput.N = 128;
PFInput.M = 127;
PFInput.MIRROR = [0, 3, 2, 1, 6, 5, 4, 9, 8, 7];
PFInput.STEP = 12;
PFInput.LAST = 8;

// lệnh tay: mỗi bước là tập hướng tương đối chấp nhận được (thứ tự thời gian)
PFInput.CMDS = {
    '236': [[1, 2], [3], [6]],
    '214': [[2, 3], [1], [4]],
    '623': [[6, 3], [2, 1], [3]],
    '63214': [[6, 9], [3], [2], [1], [4]],
    '22': [[1, 2, 3], [4, 5, 6, 7, 8, 9], [1, 2, 3]],
    '236236': [[1, 2], [3], [6], [1, 2], [3], [6]]
};
PFInput.CHARGE = {
    '[4]6': { hold: [1, 4, 7], to: [3, 6, 9], need: 40 },
    '[2]8': { hold: [1, 2, 3], to: [7, 8, 9], need: 40 }
};

PFInput.prototype = {
    reset: function () {
        for (var i = 0; i < PFInput.N; i++) { this.dir[i] = 5; this.btn[i] = 0; this.edge[i] = 0; }
        this.t = 0; this.held = 0; this.abs = 5;
        this.usedP = this.usedK = this.usedS = this.usedX = -1;
    },

    /** Ghi một khung. absDir 1-9, btns = bitmask P 1 / K 2 / S 4 / X 8. */
    push: function (absDir, btns) {
        var i = this.t & PFInput.M;
        this.edge[i] = btns & ~this.held;
        this.held = btns;
        this.dir[i] = absDir || 5;
        this.btn[i] = btns;
        this.abs = absDir || 5;
        this.t++;
    },

    /** Hướng tương đối khung hiện tại (face 1 = nhìn phải, -1 = nhìn trái). */
    rel: function (face) { return face > 0 ? this.abs : PFInput.MIRROR[this.abs]; },

    relAt: function (k, face) {          // k khung trước (0 = khung mới nhất)
        var d = this.dir[(this.t - 1 - k) & PFInput.M];
        return face > 0 ? d : PFInput.MIRROR[d];
    },

    _used: function (b) { return b === 1 ? this.usedP : b === 2 ? this.usedK : b === 4 ? this.usedS : this.usedX; },

    /**
     * Lần bấm (cạnh lên) CŨ nhất còn chưa bị tiêu của một trong các nút `mask` trong `within` khung, và (nếu có) không
     * trước khung `since`. Lấy lần cũ nhất để người bấm dồn (P P P nhanh) không bị một đòn nuốt hai lần bấm.
     * Trả số thứ tự khung tuyệt đối của lần bấm, -1 nếu không có.
     */
    pressed: function (mask, within, since) {
        for (var k = Math.min(within, this.t) - 1; k >= 0; k--) {
            var ft = this.t - 1 - k, e = this.edge[ft & PFInput.M] & mask;
            if (!e || (since !== undefined && ft < since)) continue;
            for (var b = 1; b <= 8; b <<= 1) if ((e & b) && ft > this._used(b)) return ft;
        }
        return -1;
    },

    /** Tiêu lần bấm của các nút `mask` tới khung ft (lần bấm đã dùng; bỏ trống = tới khung hiện tại). Lần bấm SAU ft vẫn còn. */
    consume: function (mask, ft) {
        if (ft === undefined || ft < 0) ft = this.t - 1;
        if (mask & 1) this.usedP = ft;
        if (mask & 2) this.usedK = ft;
        if (mask & 4) this.usedS = ft;
        if (mask & 8) this.usedX = ft;
    },

    /** Lệnh tay `code` kết thúc trong LAST khung gần nhất (theo hướng mặt `face`). */
    motion: function (code, face) {
        var ch = PFInput.CHARGE[code];
        if (ch) return this._charge(ch, face);
        var seq = PFInput.CMDS[code];
        if (!seq) return false;
        var pos = 0, win = PFInput.LAST, n = Math.min(this.t, PFInput.N);
        for (var s = seq.length - 1; s >= 0; s--) {
            var set = seq[s], found = -1;
            for (var k = pos; k < pos + win && k < n; k++) {
                if (set.indexOf(this.relAt(k, face)) >= 0) { found = k; break; }
            }
            if (found < 0) return false;
            pos = found + 1;
            win = PFInput.STEP;
        }
        return true;
    },

    _charge: function (ch, face) {
        if (ch.to.indexOf(this.relAt(0, face)) < 0) return false;
        var n = Math.min(this.t, PFInput.N), k = 1;
        while (k < 10 && k < n && ch.hold.indexOf(this.relAt(k, face)) < 0) k++;     // nhả giữ chưa quá 10 khung
        var c = 0;
        while (k < n && ch.hold.indexOf(this.relAt(k, face)) >= 0) { c++; k++; }
        return c >= ch.need;
    },

    /** Số khung liên tiếp (tính tới hiện tại) đang giữ một trong các hướng `set` — cho HUD / AI. */
    holding: function (set, face) {
        var n = Math.min(this.t, PFInput.N), c = 0;
        while (c < n && set.indexOf(this.relAt(c, face)) >= 0) c++;
        return c;
    }
};
