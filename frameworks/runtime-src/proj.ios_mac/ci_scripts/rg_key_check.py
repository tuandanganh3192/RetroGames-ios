#!/usr/bin/env python3
"""Kiem khoa XXTEA tren Xcode Cloud ma KHONG in khoa va KHONG luu gi suy ra tu khoa trong repo.

Cach kiem: tai main.jsc cua portal tu CDN (blob trong cdn-seed/portal/manifest.json, da ma hoa bang
dung khoa Android), giai ma XXTEA bang khoa trong header; khoa sai thi phan do dai cuoi khoi khong
hop le (xac suat lot ~1e-9). Kem: 4 byte dau bytecode (phien ban XDR cua SpiderMonkey) phai trung
voi bytecode jsbcc tren may build sinh ra -> jsbcc + khoa deu dung truoc khi ton ~30 phut build.

  python3 rg_key_check.py --root <goc repo> --header <rg_jsc_key.h> --jsbcc <jsbcc> [--bundle id]

Thoat: 0 = dat (hoac bo qua vi mang loi, co canh bao), 1 = khoa sai / jsbcc hong.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request

M = 0xFFFFFFFF
DELTA = 0x9E3779B9
SIGN = b"RGJS"


def _longs(b, include_length):
    n = (len(b) + 3) >> 2
    v = [0] * (n + 1 if include_length else n)
    for i, c in enumerate(b):
        v[i >> 2] |= c << ((i & 3) << 3)
    if include_length:
        v[n] = len(b)
    return v


def _mx(z, y, s, k, p, e):
    return ((((z >> 5) ^ ((y << 2) & M)) + (((y >> 3) ^ ((z << 4) & M)))) ^
            ((s ^ y) + (k[(p & 3) ^ e] ^ z))) & M


def xxtea_decrypt(data, key):
    """Giai ma khop xxtea.cpp cua cocos (xxtea_decrypt, include_length). Sai khoa -> None."""
    if len(data) < 8 or len(data) & 3:
        return None
    key = (key + b"\0" * 16)[:16]
    k = _longs(key, False)
    v = [int.from_bytes(data[i:i + 4], "little") for i in range(0, len(data), 4)]
    n = len(v) - 1
    q = 6 + 52 // (n + 1)
    s = (q * DELTA) & M
    y = v[0]
    while s != 0:
        e = (s >> 2) & 3
        for p in range(n, 0, -1):
            z = v[p - 1]
            y = v[p] = (v[p] - _mx(z, y, s, k, p, e)) & M
        z = v[n]
        y = v[0] = (v[0] - _mx(z, y, s, k, 0, e)) & M
        s = (s - DELTA) & M
    total = len(v) << 2
    m = v[-1]
    if m < total - 7 or m > total - 4:
        return None
    raw = b"".join(x.to_bytes(4, "little") for x in v[:-1])
    return raw[:m]


def read_key(header):
    with open(header, "r", encoding="utf-8") as f:
        m = re.search(r'#define\s+JSC_XXTEA_KEY\s+"([^"]*)"', f.read())
    if not m or not m.group(1):
        sys.exit("rg_key_check: header khong co khoa")
    return m.group(1).encode("utf-8")


def jsbcc_magic(jsbcc):
    with tempfile.TemporaryDirectory() as d:
        js = os.path.join(d, "t.js")
        out = js + "c"
        with open(js, "w") as f:
            f.write("var rgCiProbe = 1;\n")
        try:
            r = subprocess.run([jsbcc, js, out], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        except OSError as e:  # "Bad CPU type in executable" (khong co Rosetta) roi vao day
            print("rg_key_check: LOI: khong chay duoc jsbcc (%s). jsbcc la x86_64 (libjs_static.a mac 2017 chi co "
                  "x86_64); may build Apple Silicon khong co Rosetta thi khong dong goi .jsc duoc." % e)
            sys.exit(1)
        if r.returncode != 0 or not os.path.isfile(out) or os.path.getsize(out) == 0:
            print("rg_key_check: LOI: jsbcc khong sinh bytecode (rc=%d): %s"
                  % (r.returncode, r.stdout.decode("utf-8", "replace")[:400]))
            sys.exit(1)
        with open(out, "rb") as f:
            return f.read(4)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True)
    ap.add_argument("--header", required=True)
    ap.add_argument("--jsbcc", required=True)
    ap.add_argument("--bundle", default="com.app.test.portrait")
    a = ap.parse_args()

    key = read_key(a.header)
    magic = jsbcc_magic(a.jsbcc)
    print("rg_key_check: jsbcc chay duoc, phien ban bytecode %s" % magic.hex())

    # Seed manifest co the MA HOA (dau "RGMF" + than XXTEA cung khoa, publish-cdn.py MANIFEST_ENC_APPS - vd Retro Console
    # nes.snes.gba.fcemulator.classic.ios, 11/12/2026): giai ma truoc khi doc JSON; khong co dau thi doc tran nhu cu.
    with open(os.path.join(a.root, "cdn-seed", "portal", "manifest.json"), "rb") as f:
        raw = f.read()
    if raw.startswith(b"RGMF"):
        raw = xxtea_decrypt(raw[4:], key)
        if raw is None:
            print("rg_key_check: LOI: KHOA SAI - khong giai ma duoc seed manifest (RGMF) trong goi")
            return 1
    man = json.loads(raw.decode("utf-8"))
    # Portal dong goi (rgpack.PACKED_APPS) thi main.jsc mang ten bam a/<sha256(khoa + "\n" + "main.jsc")[:20]>.bin
    hashed = "a/%s.bin" % hashlib.sha256(key + b"\nmain.jsc").hexdigest()[:20]
    ent = next((e for e in man.get("files", []) if e.get("path") in ("main.jsc", hashed)), None)
    with open(os.path.join(a.root, "frameworks", "runtime-src", "Classes", "BootCdn.cpp"), "r", encoding="utf-8") as f:
        m = re.search(r'kBaseUrl[^"\n]*"(https://[^"]+)"', f.read())
    if not ent or not m:
        print("rg_key_check: CANH BAO: khong tim thay main.jsc trong seed / kBaseUrl -> bo qua kiem khoa")
        return 0
    url = "%s/portals/ios/%s/blobs/%s%s" % (m.group(1), a.bundle, ent["sha256"], os.path.splitext(ent["path"])[1])   # iOS: portals/ios/<bundle> (BootCdn.cpp)
    try:
        # User-Agent rieng: Cloudflare tra 403 cho UA mac dinh "Python-urllib" (da gap 08/12).
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (RetroGames-ios-ci)"})
        with urllib.request.urlopen(req, timeout=30) as r:  # urllib theo HTTPS_PROXY cua Xcode Cloud
            blob = r.read()
    except Exception as e:  # mang loi thi khong chan build, chi canh bao
        print("rg_key_check: CANH BAO: khong tai duoc %s (%s) -> bo qua kiem khoa" % (url, e))
        return 0
    if not blob.startswith(SIGN):
        print("rg_key_check: CANH BAO: blob main.jsc khong co dau RGJS -> bo qua kiem khoa")
        return 0
    plain = xxtea_decrypt(blob[len(SIGN):], key)
    if plain is None:
        print("rg_key_check: LOI: KHOA SAI - RG_JSC_XXTEA_KEY khong giai ma duoc main.jsc cua portal tren CDN. "
              "Dan lai dung khoa (cung khoa Android PROP_JSC_XXTEA_KEY).")
        return 1
    if plain[:4] != magic:
        print("rg_key_check: LOI: khoa dung nhung bytecode CDN (%s) khac phien ban jsbcc tren may build (%s)"
              % (plain[:4].hex(), magic.hex()))
        return 1
    print("rg_key_check: DAT - khoa giai ma dung main.jsc tren CDN (%d byte), cung phien ban bytecode" % len(plain))
    return 0


if __name__ == "__main__":
    sys.exit(main())
