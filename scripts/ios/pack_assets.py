#!/usr/bin/env python3
"""Dong goi JS + tai nguyen vao goi app iOS — ban iOS cua khoi `mergeAssets` trong
proj.android/app/build.gradle (Android KHONG doi, file nay chi doc theo).

Chay tu pha Run Script "Copy game assets (pack_assets.py)" cua target ClientJS-mobile
(scripts/ios/setup_xcodeproj.rb), hoac tay:

  python3 scripts/ios/pack_assets.py --out <thu muc .app> [--protect] [--app com.app.test.portrait]

Giong build.gradle:
  1. Game `cloud: true` trong cdn-parts.json KHONG vao goi (src + res + seed), tru game chu
     (GameUtils.MAIN_GAME_SCENE) — nuong kem seed, thieu seed thi dung build.
  2. Chep main.js, project.json, config.json, cdn-parts.json, cdn-seed/ (tru README.md + seed game
     cloud), src/, res/, script/ (runtime JS cua engine; ban protect bo debugger/ + jsb_debugger.js).
  3. --protect (Release): moi .js duoi main.js / src/ / script/ -> bytecode SpiderMonkey 33 (.jsc) roi
     "RGJS" + XXTEA (tools/jsc-protect/build_jsc.py, dung y ham + khoa cua Android), xoa .js goc;
     ban app trong rgpack.PACKED_APPS thi bam ten + ma hoa ca cay (rgpack.pack_tree).

Khac Android co chu y:
  - jsbcc ban macOS (scripts/ios/jsbcc, link libjs_static.a mac cua repo) thay jsbcc.exe.
  - Khoa XXTEA doc tu header ngoai repo (~/rg-ios/secrets/rg_jsc_key.h, xem docs/ios/MAC.md muc 2),
    truyen vao build_jsc TRONG tien trinh (khong len dong lenh -> khong lo trong log / ps).
  - Khong chay publish-cdn.py --check-seed (cloudflare/ khong o tren Mac; portal CDN hien la ban
    Android, seed iOS chua co y nghia — xem MAC.md).
  - Dung san o thu muc tam roi rsync vao .app: chi file doi moi chep lai; .jsc co cache theo sha256
    cua .js (build lai ~vai giay thay vi bien dich lai ca ~600 file).
"""
import argparse
import fnmatch
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
JSC_DIR = os.path.join(ROOT, "tools", "jsc-protect")
sys.path.insert(0, JSC_DIR)
import build_jsc  # noqa: E402  (compile_one, SIGN)
import rgpack  # noqa: E402
from xxtea import encrypt  # noqa: E402

JS_BINDINGS_SCRIPT = os.path.join(ROOT, "frameworks", "cocos2d-x", "cocos", "scripting",
                                  "js-bindings", "script")
TOP_FILES = ["main.js", "project.json", "config.json", "cdn-parts.json"]
# Goc do script nay quan ly trong .app — rsync --delete chi trong pham vi nay.
MANAGED = ["main.js", "main.jsc", "project.json", "config.json", "cdn-parts.json",
           "cdn-seed", "src", "res", "script", "a"]


def die(msg):
    sys.stderr.write("pack_assets: LOI: %s\n" % msg)
    sys.exit(1)


def read_key(header):
    if not os.path.isfile(header):
        die("khong thay header khoa %s (docs/ios/MAC.md muc 2)" % header)
    with open(header, "r", encoding="utf-8") as f:
        m = re.search(r'#define\s+JSC_XXTEA_KEY\s+"([^"]*)"', f.read())
    if not m or not m.group(1):
        die("%s khong co #define JSC_XXTEA_KEY \"...\"" % header)
    return m.group(1)


def cloud_excludes():
    """Y het khoi tinh cloud_*_excludes trong build.gradle."""
    if not os.path.isfile(os.path.join(ROOT, "cdn-parts.json")):
        # Ban iOS LITE (nhanh ios-lite-no-games): khong co game / CDN -> goi = dung nhung gi con trong src/ res/.
        return set(), [], [], [], None
    with open(os.path.join(ROOT, "cdn-parts.json"), "r", encoding="utf-8") as f:
        parts = json.load(f)
    with open(os.path.join(ROOT, "src", "Utils", "GameUtils.js"), "r", encoding="utf-8") as f:
        m = re.search(r'(?m)^GameUtils\.MAIN_GAME_SCENE\s*=\s*"([^"]*)"', f.read())
    main_scene = m.group(1) if m else ""
    games = {k: v for k, v in (parts.get("games") or {}).items()
             if not k.startswith("_") and isinstance(v, dict)}
    main_part = None
    for name, g in games.items():
        if g.get("cloud") and main_scene and g.get("scene") == main_scene:
            main_part = name
    main_files = set(games[main_part].get("files") or []) if main_part else set()
    main_res = (games[main_part].get("res") or []) if main_part else []

    def main_res_hit(d):
        return any(d == r or d.startswith(r + "/") or r.startswith(d + "/") for r in main_res)

    src_ex, res_ex, seed_ex, cloud_names = set(), [], [], []
    for name, g in games.items():
        if not g.get("cloud") or name == main_part:
            continue
        cloud_names.append(name)
        for p in g.get("files") or []:
            if p in main_files:
                continue
            if p.startswith("src/"):
                src_ex.add(p[4:])
        for d in g.get("res") or []:
            if main_res_hit(d):
                continue
            if d.startswith("res/"):
                res_ex.append(d[4:])
        seed_ex.append("games/%s" % name)
    if main_part and not os.path.isfile(os.path.join(ROOT, "cdn-seed", "games", main_part, "state.json")):
        die("Game chu %s chua co cdn-seed/games/%s/ (publish-cdn.py game %s --seed-from-cdn)"
            % (main_part, main_part, main_part))
    return src_ex, res_ex, seed_ex, cloud_names, (games[main_part] if main_part else None)


def under(rel, dirs):
    return any(rel == d or rel.startswith(d + "/") for d in dirs)


def copy_if_changed(src, dst):
    try:
        s, d = os.stat(src), os.stat(dst)
        if s.st_size == d.st_size and int(s.st_mtime) == int(d.st_mtime):
            return False
    except FileNotFoundError:
        pass
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)
    return True


def collect(stage, protect):
    """Danh sach (rel trong goi, duong dan nguon)."""
    src_ex, res_ex, seed_ex, cloud_names, main_game = cloud_excludes()
    items = []
    for f in TOP_FILES:
        p = os.path.join(ROOT, f)
        if os.path.isfile(p):
            items.append((f, p))

    def walk(base, prefix, skip):
        for d, dirs, names in os.walk(base):
            dirs.sort()
            for n in sorted(names):
                full = os.path.join(d, n)
                rel = os.path.relpath(full, base).replace(os.sep, "/")
                if n == ".DS_Store" or skip(rel):
                    continue
                items.append((prefix + rel, full))

    walk(os.path.join(ROOT, "cdn-seed"), "cdn-seed/",
         lambda r: r == "README.md" or under(r, seed_ex))
    walk(os.path.join(ROOT, "src"), "src/", lambda r: r in src_ex)
    walk(os.path.join(ROOT, "res"), "res/", lambda r: under(r, res_ex))
    walk(JS_BINDINGS_SCRIPT, "script/",
         lambda r: protect and (r.startswith("debugger/") or r == "jsb_debugger.js"))
    if main_game:
        have = {r for r, _ in items}
        miss = [f for f in (main_game.get("files") or []) if f not in have]
        miss += [d for d in (main_game.get("res") or []) if not any(r.startswith(d + "/") for r in have)]
        if miss:
            die("game chu thieu %d muc trong goi (vd %s)" % (len(miss), miss[0]))
    return items, cloud_names


def is_jsc_root(rel):
    return rel == "main.js" or (rel.endswith(".js") and rel.startswith(("src/", "script/")))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="thu muc goc .app (TARGET_BUILD_DIR/...app)")
    ap.add_argument("--stage", help="thu muc dung tam (mac dinh <out>/../rg-assets-stage)")
    ap.add_argument("--protect", action="store_true", help=".js -> .jsc ma hoa (Release)")
    ap.add_argument("--app", default="", help="bundle id; trong rgpack.PACKED_APPS thi bam ten + ma hoa")
    ap.add_argument("--force-rgpack", action="store_true", help="THU: ep rgpack du app khong trong PACKED_APPS")
    ap.add_argument("--key-header", default=os.path.expanduser("~/rg-ios/secrets/rg_jsc_key.h"))
    ap.add_argument("--jsbcc", default=os.path.join(ROOT, "build", "ios-tools", "jsbcc"))
    args = ap.parse_args()

    out = os.path.abspath(args.out)
    # Luat sau su co 08/12 (rsync --delete vao /): thu muc dich (co rsync --delete ben duoi) phai la goi .app.
    if not args.out or not out.rstrip("/").endswith(".app") or out.count("/") < 3:
        die("--out phai la thu muc <...>.app, nhan: %r" % args.out)
    stage = os.path.abspath(args.stage or os.path.join(os.path.dirname(out), "rg-assets-stage"))
    packed = args.protect and (rgpack.is_packed_app(args.app) or args.force_rgpack)
    key = read_key(args.key_header).encode("utf-8") if args.protect else None
    if args.protect and not os.path.isfile(args.jsbcc):
        subprocess.check_call(["bash", os.path.join(ROOT, "scripts", "ios", "jsbcc", "build_jsbcc.sh")])

    items, cloud_names = collect(stage, args.protect)
    print("pack_assets: game cloud khong vao goi -> %s" % (", ".join(cloud_names) or "(khong co)"))

    # Thu muc tam: plain/ = ban sao nguon (giu mtime), jsc-cache/<sha>.jsc = bytecode da ma hoa.
    plain = os.path.join(stage, "plain")
    cache = os.path.join(stage, "jsc-cache")
    tree = os.path.join(stage, "tree")  # dung cuoi cung -> rsync vao .app
    os.makedirs(cache, exist_ok=True)
    keep = set()
    n_copy = n_jsc = n_cache = 0
    total_js = total_jsc = 0
    keytag = hashlib.sha256(key).hexdigest()[:12] if key else ""
    for rel, src in items:
        if args.protect and is_jsc_root(rel):
            with open(src, "rb") as f:
                data = f.read()
            # Ten file nam trong bytecode (jsbcc goi voi duong dan nao thi ghi duong dan do) ->
            # cache theo ca noi dung lan ten logic.
            h = hashlib.sha256(data + b"\0" + rel.encode() + b"\0" + keytag.encode()).hexdigest()
            cpath = os.path.join(cache, h + ".jsc")
            if not os.path.isfile(cpath):
                tmp_js = os.path.join(stage, "tmp", rel)
                os.makedirs(os.path.dirname(tmp_js), exist_ok=True)
                with open(tmp_js, "wb") as f:
                    f.write(data)
                tmp_out = tmp_js + "c"
                if not build_jsc.compile_one(args.jsbcc, tmp_js, tmp_out):
                    die("khong bien dich duoc %s" % rel)
                with open(tmp_out, "rb") as f:
                    bytecode = f.read()
                with open(cpath + ".part", "wb") as f:
                    f.write(build_jsc.SIGN + encrypt(bytecode, key))
                os.replace(cpath + ".part", cpath)
                os.remove(tmp_js)
                os.remove(tmp_out)
                n_jsc += 1
            else:
                n_cache += 1
            total_js += len(data)
            total_jsc += os.path.getsize(cpath)
            dst_rel = rel[:-3] + ".jsc"
            dst = os.path.join(plain, dst_rel)
            if copy_if_changed(cpath, dst):
                n_copy += 1
            keep.add(dst_rel)
        else:
            if copy_if_changed(src, os.path.join(plain, rel)):
                n_copy += 1
            keep.add(rel)

    # Don file thua trong plain/ (file nguon da xoa / game chuyen sang cloud).
    for d, _dirs, names in os.walk(plain, topdown=False):
        for n in names:
            rel = os.path.relpath(os.path.join(d, n), plain).replace(os.sep, "/")
            if rel not in keep:
                os.remove(os.path.join(d, n))
        if d != plain and not os.listdir(d):
            os.rmdir(d)

    if args.protect:
        print("pack_assets: jsc %d file (%d bien dich moi, %d tu cache), %d KB js -> %d KB jsc"
              % (n_jsc + n_cache, n_jsc, n_cache, total_js // 1024, total_jsc // 1024))
        left = [r for r in keep if is_jsc_root(r)]
        if left:
            die("con .js chua bien dich: %s" % left[0])

    src_tree = plain
    if packed:
        # rgpack.pack_tree lam TAI CHO va xoa file goc -> chay tren ban sao.
        if os.path.isdir(tree):
            shutil.rmtree(tree)
        shutil.copytree(plain, tree, copy_function=shutil.copy2)
        rgpack.pack_tree(tree, key, log=lambda m: print("pack_assets: " + m))
        src_tree = tree
    elif args.protect and args.app:
        print("pack_assets: %s khong nam trong rgpack.PACKED_APPS -> giu ten that / anh ro (nhu APK)" % args.app)

    # Vao .app: xoa cac goc do script quan ly roi rsync (chi chep file khac).
    os.makedirs(out, exist_ok=True)
    present = set(os.listdir(src_tree))
    for name in MANAGED:
        p = os.path.join(out, name)
        if name not in present and os.path.lexists(p):
            if os.path.isdir(p) and not os.path.islink(p):
                shutil.rmtree(p)
            else:
                os.remove(p)
    for name in sorted(present):
        s = os.path.join(src_tree, name)
        if os.path.isdir(s):
            subprocess.check_call(["rsync", "-a", "--delete", s + "/", os.path.join(out, name) + "/"])
        else:
            subprocess.check_call(["rsync", "-a", s, os.path.join(out, name)])
    size = 0
    for name in present:
        p = os.path.join(out, name)
        if os.path.isdir(p):
            for d, _x, ns in os.walk(p):
                size += sum(os.path.getsize(os.path.join(d, n)) for n in ns)
        else:
            size += os.path.getsize(p)
    print("pack_assets: %s%s -> %s (%d file chep moi, %.1f MB)"
          % ("jsc" if args.protect else "js tho", " + rgpack" if packed else "", out, n_copy, size / 1048576.0))


if __name__ == "__main__":
    main()
