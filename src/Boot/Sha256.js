/**
 * SHA-256 thuần JS trên Uint8Array.
 *
 * Vì sao phải tự viết: cocos2d-x 3.17 không bind hàm băm nào ra JS. Cả cơ chế
 * cập nhật động đứng trên một câu hỏi duy nhất — "file vừa tải về có đúng là
 * file manifest nói không" — mà không trả lời được câu đó thì mọi thứ còn lại
 * chỉ là chép byte một cách tin tưởng.
 *
 * Đây KHÔNG phải lớp bảo mật. Blob đi qua HTTPS, tính toàn vẹn do TLS lo. Băm ở
 * đây để bắt lỗi ghi dở, tải thiếu, đĩa đầy giữa chừng — những thứ TLS không
 * thấy vì chúng xảy ra sau khi byte đã về tới máy.
 */

var Sha256 = {};

(function () {

    var K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5,
        0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
        0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
        0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
        0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
        0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
        0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    var HEX = "0123456789abcdef";

    // Mảng dùng lại giữa các lần gọi. Băm chạy trong vòng lặp qua vài chục file
    // ngay lúc mở app; cấp phát mới 64 phần tử mỗi block là ép GC làm việc đúng
    // lúc người dùng đang nhìn màn splash.
    var w = new Int32Array(64);

    /**
     * Bo bam TUNG KHUC: create() -> update(bytes, start, end) nhieu lan -> hex().
     *
     * Vi sao can: bam thuan JS chay tren luong chinh, tren may thap co the chi
     * duoc ~1 MB/s. Bo tai goi manh (CdnUpdater._applyBundle) bam mot manh 512 KB
     * trong MOT khung hinh la dung hinh nua giay moi manh. Co update() thi no bam
     * moi khung mot khoi nho roi nhuong lai cho engine ve.
     */
    Sha256.create = function () {
        return new Hasher();
    };

    function Hasher() {
        this.h = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                                 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
        this.buf = new Uint8Array(64);   // phan du chua du mot block
        this.bufLen = 0;
        this.total = 0;                  // tong so byte da nhan
    }

    /**
     * @param {Uint8Array} bytes
     * @param {number} [start=0]
     * @param {number} [end=bytes.length]
     */
    Hasher.prototype.update = function (bytes, start, end) {
        var i = start || 0;
        var stop = (end === undefined) ? bytes.length : end;
        if (stop > bytes.length) stop = bytes.length;
        if (i >= stop) return this;
        this.total += stop - i;
        if (this.bufLen) {
            while (this.bufLen < 64 && i < stop) this.buf[this.bufLen++] = bytes[i++];
            if (this.bufLen < 64) return this;
            block(this.h, this.buf, 0);
            this.bufLen = 0;
        }
        while (i + 64 <= stop) {
            block(this.h, bytes, i);
            i += 64;
        }
        while (i < stop) this.buf[this.bufLen++] = bytes[i++];
        return this;
    };

    /** Ket thuc va tra 64 ky tu hex thuong. Khong goi update() sau do nua. */
    Hasher.prototype.hex = function () {
        // Dem: 1 byte 0x80, roi so 0 cho toi khi con dung 8 byte cuoi block,
        // 8 byte do la do dai tinh bang BIT, big-endian.
        var len = this.bufLen;
        var padded = (len + 9 <= 64) ? 64 : 128;
        var m = new Uint8Array(padded);
        m.set(this.buf.subarray(0, len));
        m[len] = 0x80;
        // Do dai bit co the vuot 32 bit voi file tren 512 MB. Khong dung toan tu
        // bit de tach (chung cat ve 32 bit), chia bang so thuc roi moi cat.
        var bitLen = this.total * 8;
        var hi = Math.floor(bitLen / 4294967296);
        var lo = bitLen - hi * 4294967296;
        m[padded - 8] = (hi >>> 24) & 0xff;
        m[padded - 7] = (hi >>> 16) & 0xff;
        m[padded - 6] = (hi >>> 8) & 0xff;
        m[padded - 5] = hi & 0xff;
        m[padded - 4] = (lo / 16777216) & 0xff;
        m[padded - 3] = (lo / 65536) & 0xff;
        m[padded - 2] = (lo / 256) & 0xff;
        m[padded - 1] = lo & 0xff;
        var h = new Int32Array(this.h);
        for (var off = 0; off < padded; off += 64) block(h, m, off);
        return word(h[0]) + word(h[1]) + word(h[2]) + word(h[3])
             + word(h[4]) + word(h[5]) + word(h[6]) + word(h[7]);
    };

    /**
     * @param {Uint8Array} bytes
     * @returns {string} 64 ky tu hex thuong
     */
    Sha256.hex = function (bytes) {
        return new Hasher().update(bytes, 0, bytes.length).hex();
    };

    /** Mot block 64 byte cua m tu off, cong don vao h (8 word). */
    function block(hs, m, off) {
        var i;
        for (i = 0; i < 16; i++) {
            w[i] = (m[off + i * 4] << 24) | (m[off + i * 4 + 1] << 16)
                 | (m[off + i * 4 + 2] << 8) | m[off + i * 4 + 3];
        }
        for (i = 16; i < 64; i++) {
            var w15 = w[i - 15];
            var w2 = w[i - 2];
            var s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
            var s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }

        var a = hs[0], b = hs[1], c = hs[2], d = hs[3], e = hs[4], f = hs[5], g = hs[6], h = hs[7];

        for (i = 0; i < 64; i++) {
            var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
            var ch = (e & f) ^ (~e & g);
            var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
            var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
            var maj = (a & b) ^ (a & c) ^ (b & c);
            var t2 = (S0 + maj) | 0;

            h = g;
            g = f;
            f = e;
            e = (d + t1) | 0;
            d = c;
            c = b;
            b = a;
            a = (t1 + t2) | 0;
        }

        hs[0] = (hs[0] + a) | 0;
        hs[1] = (hs[1] + b) | 0;
        hs[2] = (hs[2] + c) | 0;
        hs[3] = (hs[3] + d) | 0;
        hs[4] = (hs[4] + e) | 0;
        hs[5] = (hs[5] + f) | 0;
        hs[6] = (hs[6] + g) | 0;
        hs[7] = (hs[7] + h) | 0;
    }

    function word(v) {
        var s = "";
        for (var i = 28; i >= 0; i -= 4)
            s += HEX.charAt((v >>> i) & 0xf);
        return s;
    }

})();
