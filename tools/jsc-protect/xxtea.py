"""XXTEA khop tung byte voi frameworks/cocos2d-x/external/xxtea/xxtea.cpp."""
M = 0xFFFFFFFF
DELTA = 0x9E3779B9

def _to_longs(b, include_length):
    n = len(b) >> 2
    if len(b) & 3: n += 1
    v = [0] * (n + 1 if include_length else n)
    for i, c in enumerate(b):
        v[i >> 2] |= c << ((i & 3) << 3)
    if include_length:
        v[n] = len(b)
    return v

def _to_bytes(v):
    return bytes((v[i >> 2] >> ((i & 3) << 3)) & 0xFF for i in range(len(v) << 2))

def _mx(z, y, sum_, k, p, e):
    return ((((z >> 5) ^ ((y << 2) & M)) + (((y >> 3) ^ ((z << 4) & M)))) ^
            ((sum_ ^ y) + (k[(p & 3) ^ e] ^ z))) & M

def encrypt(data, key):
    key = (key + b'\0' * 16)[:16]
    v, k = _to_longs(data, True), _to_longs(key, False)
    n = len(v) - 1
    if n < 1: return data
    z, y, sum_, q = v[n], v[0], 0, 6 + 52 // (n + 1)
    while q > 0:
        q -= 1
        sum_ = (sum_ + DELTA) & M
        e = (sum_ >> 2) & 3
        for p in range(n):
            y = v[p + 1]
            z = v[p] = (v[p] + _mx(z, y, sum_, k, p, e)) & M
        y = v[0]
        z = v[n] = (v[n] + _mx(z, y, sum_, k, n, e)) & M
    return _to_bytes(v)

def decrypt(data, key):
    """Nguoc lai encrypt(). Can o phia may dev de DOC lai manifest da ma hoa tren CDN
    (publish-cdn.py: lenh hold, read_live_manifest). App giai ma bang xxtea.cpp."""
    key = (key + b'\0' * 16)[:16]
    v, k = _to_longs(data, False), _to_longs(key, False)
    n = len(v) - 1
    if n < 1: return data
    z, y, q = v[n], v[0], 6 + 52 // (n + 1)
    sum_ = (q * DELTA) & M
    while sum_ != 0:
        e = (sum_ >> 2) & 3
        for p in range(n, 0, -1):
            z = v[p - 1]
            y = v[p] = (v[p] - _mx(z, y, sum_, k, p, e)) & M
        z = v[n]
        y = v[0] = (v[0] - _mx(z, y, sum_, k, 0, e)) & M
        sum_ = (sum_ - DELTA) & M
    # Byte cuoi cua mang long la do dai that (encrypt ghi kem include_length=True).
    length = v[n]
    out = _to_bytes(v[:n])
    if length < (n - 1) * 4 or length > n * 4:
        raise ValueError("xxtea.decrypt: do dai khong hop le (khoa lech?)")
    return out[:length]
