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
